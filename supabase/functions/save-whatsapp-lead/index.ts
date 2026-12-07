import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://oficinadeestudosrec.vercel.app",
  "https://form.oficinadeestudos.com",
  "https://aulao.oficinadeestudos.com",
  "https://formu.oficinadeestudos.com",
  "https://ebook.oficinadeestudos.com",
  "https://oficinadeestudos.com",
  "http://localhost:3000",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const extraOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "";
  const allowed = extraOrigin
    ? [...DEFAULT_ALLOWED_ORIGINS, extraOrigin]
    : DEFAULT_ALLOWED_ORIGINS;

  const allowOrigin = allowed.includes(origin) ? origin : allowed[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  corsHeaders: Record<string, string> = {}
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhoneBR(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 11;
}

const VALID_INTERESTS = new Set(["enem", "ssa"]);
const VALID_ORIGINS = new Set(["whatsapp", "email", "aulao", "formu"]);

serve(async (req: Request) => {
  const cors = getCorsHeaders(req);
  const reply = (body: Record<string, unknown>, status = 200) =>
    jsonResponse(body, status, cors);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  if (req.method !== "POST") {
    return reply({ error: "Método não permitido." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  if (!supabaseUrl || !serviceRoleKey) {
    return reply({ error: "Configuração do servidor incompleta." }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const origin = String(body.origin ?? "whatsapp").trim().toLowerCase();
    const funnelId = String(body.funnel_id ?? (origin === "aulao" ? "funil-aulao" : origin === "formu" ? "funil-formu" : "funil-whatsapp")).trim();
    const entryPage = String(body.entry_page ?? (origin === "aulao" ? "/funil-aulao" : origin === "formu" ? "/funil-formu" : "/funil-captacao-whatsapp")).trim();
    const rawCampaignId = body.campaign_id ? String(body.campaign_id).trim() : null;
    const campaignId = (rawCampaignId && rawCampaignId !== "null" && rawCampaignId !== "undefined" && rawCampaignId !== "") ? rawCampaignId : null;
    const privacyConsent = Boolean(body.privacy_consent);
    const customAnswers = (body.custom_answers && typeof body.custom_answers === "object" && !Array.isArray(body.custom_answers))
      ? body.custom_answers
      : {};

    // Segmentation fields
    const interest = body.interest ? String(body.interest).trim().toLowerCase() : null;
    const schoolYear = body.school_year_2027 ? String(body.school_year_2027).trim().toLowerCase() : null;
    const classSchedule = body.class_schedule ? String(body.class_schedule).trim() : null;
    const modality = body.modality ? String(body.modality).trim().toLowerCase() : null;
    const schoolNetwork = body.school_network ? String(body.school_network).trim().toLowerCase() : null;

    // Origin validation
    const safeOrigin = VALID_ORIGINS.has(origin) ? origin : "whatsapp";

    // Common validations
    if (safeOrigin !== "formu") {
      if (name.length < 3 || name.length > 120) {
        return reply({ error: "Informe um nome válido (mínimo 3 caracteres)." }, 400);
      }
      if (!isValidEmail(email) || email.length > 200) {
        return reply({ error: "Informe um e-mail válido." }, 400);
      }
      if (!isValidPhoneBR(phone)) {
        return reply({ error: "Informe um WhatsApp válido com DDD." }, 400);
      }
    } else {
      if (email && !isValidEmail(email)) {
        return reply({ error: "Informe um e-mail válido." }, 400);
      }
      if (phone && !isValidPhoneBR(phone)) {
        return reply({ error: "Informe um WhatsApp válido com DDD." }, 400);
      }
    }
    if (!privacyConsent) {
      return reply({ error: "É obrigatório aceitar a política de privacidade." }, 400);
    }

    // Strict validation only if origin is whatsapp
    if (safeOrigin === "whatsapp") {
      if (!interest || !VALID_INTERESTS.has(interest)) {
        return reply({ error: "Selecione um interesse válido (ENEM ou SSA)." }, 400);
      }
      if (interest === "enem" && !modality) {
        return reply({ error: "Selecione uma modalidade válida (Online ou Presencial)." }, 400);
      }
      if (interest === "ssa" && !classSchedule) {
        return reply({ error: "Selecione um horário de aula." }, 400);
      }
      if (!schoolNetwork) {
        return reply({ error: "Selecione uma rede de ensino válida." }, 400);
      }
    }

    const phoneDigits = phone.replace(/\D/g, "");
    const nowIso = new Date().toISOString();

    // Check existing lead
    let existingLead: { id: string } | null = null;
    if (email) {
      let queryEmail = supabase
        .from("leads")
        .select("id")
        .eq("origin", safeOrigin);

      if ((safeOrigin === "aulao" || safeOrigin === "formu") && campaignId) {
        queryEmail = queryEmail.eq("campaign_id", campaignId);
      }

      const { data: existingByEmail } = await queryEmail
        .ilike("email", email)
        .maybeSingle();
      existingLead = existingByEmail;
    }

    if (!existingLead && phoneDigits) {
      let queryPhone = supabase
        .from("leads")
        .select("id")
        .eq("origin", safeOrigin);

      if ((safeOrigin === "aulao" || safeOrigin === "formu") && campaignId) {
        queryPhone = queryPhone.eq("campaign_id", campaignId);
      }

      const { data: existingByPhone } = await queryPhone
        .eq("phone_digits", phoneDigits)
        .maybeSingle();

      existingLead = existingByPhone;
    }

    if (existingLead) {
      const updateData: Record<string, unknown> = {
        name: name || "Visitante",
        email: email || "",
        phone: phone || "",
        entry_page: entryPage,
        funnel_id: funnelId,
        updated_at: nowIso,
      };

      if (interest) updateData.interest = interest;
      if (schoolYear) updateData.school_year_2027 = schoolYear;
      if (classSchedule) updateData.class_schedule = classSchedule;
      if (modality) updateData.modality = modality;
      if (schoolNetwork) updateData.school_network = schoolNetwork;
      if (campaignId) updateData.campaign_id = campaignId;
      if (Object.keys(customAnswers).length > 0) updateData.custom_answers = customAnswers;

      const { error: updateErr } = await supabase
        .from("leads")
        .update(updateData)
        .eq("id", existingLead.id);

      if (updateErr) {
        console.error("Lead update error:", updateErr);
        return reply({ error: "Erro ao atualizar cadastro: " + (updateErr?.message || "") }, 500);
      }

      return reply({ ok: true, lead_id: existingLead.id, updated: true });
    }

    const insertData: Record<string, unknown> = {
      name: name || "Visitante",
      email: email || "",
      phone: phone || "",
      campaign_id: campaignId,
      privacy_consent: true,
      origin: safeOrigin,
      entry_page: entryPage,
      funnel_id: funnelId,
      interest,
      school_year_2027: schoolYear,
      class_schedule: classSchedule,
      modality,
      school_network: schoolNetwork,
      custom_answers: customAnswers,
      lead_status: "novo",
      updated_at: nowIso,
    };

    const { data: insertedLead, error: insertErr } = await supabase
      .from("leads")
      .insert(insertData)
      .select("id")
      .single();

    if (insertErr || !insertedLead) {
      console.error("Lead insert error:", insertErr);
      return reply({ error: "Erro ao registrar cadastro: " + (insertErr?.message || "") }, 500);
    }

    return reply({ ok: true, lead_id: insertedLead.id, updated: false });
  } catch (err) {
    console.error("Unexpected error in save-whatsapp-lead:", err);
    return reply({ error: "Erro interno ao processar solicitação." }, 500);
  }
});
