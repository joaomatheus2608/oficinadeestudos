-- ============================================================
-- OFICINA DE ESTUDOS — MIGRATION 004:
-- Suporte a 3 Funis (WhatsApp, E-mail, Aulão) e Horários de Turma
-- ============================================================

-- 1. Torna campaign_id opcional (leads do WhatsApp não têm campanha; e-mail e aulão podem ter)
ALTER TABLE public.leads ALTER COLUMN campaign_id DROP NOT NULL;

-- 2. Adiciona coluna de horário de turma e ajusta checagens de origem e etapas
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS class_schedule TEXT,
  ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'email',
  ADD COLUMN IF NOT EXISTS entry_page TEXT,
  ADD COLUMN IF NOT EXISTS funnel_id TEXT,
  ADD COLUMN IF NOT EXISTS interest TEXT,
  ADD COLUMN IF NOT EXISTS school_year_2027 TEXT,
  ADD COLUMN IF NOT EXISTS modality TEXT,
  ADD COLUMN IF NOT EXISTS school_network TEXT,
  ADD COLUMN IF NOT EXISTS lead_status TEXT NOT NULL DEFAULT 'novo',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 3. Atualiza as constraints com segurança
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_origin_check;
ALTER TABLE public.leads ADD CONSTRAINT leads_origin_check CHECK (origin IN ('whatsapp', 'email', 'aulao'));

-- 4. Cria índices de performance para filtros no painel
CREATE INDEX IF NOT EXISTS idx_leads_origin ON public.leads (origin);
CREATE INDEX IF NOT EXISTS idx_leads_interest ON public.leads (interest);
CREATE INDEX IF NOT EXISTS idx_leads_school_year ON public.leads (school_year_2027);
CREATE INDEX IF NOT EXISTS idx_leads_class_schedule ON public.leads (class_schedule);
CREATE INDEX IF NOT EXISTS idx_leads_modality ON public.leads (modality);
CREATE INDEX IF NOT EXISTS idx_leads_school_network ON public.leads (school_network);
