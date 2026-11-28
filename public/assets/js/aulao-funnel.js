/**
 * OFICINA DE ESTUDOS — Funil Aulão
 * - Lê a campanha ativa do Supabase (título, descrição, imagem)
 * - Coleta dados do aluno em 3 etapas (Nome, E-mail, WhatsApp + LGPD)
 * - Salva o lead no Supabase com origem "aulao" e vínculo com a campanha
 * - Redireciona automaticamente para o WhatsApp com mensagem formatada
 */
(function () {
  'use strict';

  let activeCampaign = null;
  let isSubmitting = false;

  // DOM
  const heroTitle = document.getElementById('hero-title');
  const heroTitleHL = document.getElementById('hero-title-highlight');
  const heroDesc = document.getElementById('hero-desc');
  const heroBadge = document.getElementById('hero-badge-text');
  const heroImage = document.getElementById('hero-image');

  const form = document.getElementById('aulao-form');
  const fName = document.getElementById('aulao-name');
  const fEmail = document.getElementById('aulao-email');
  const fPhone = document.getElementById('aulao-phone');
  const fPrivacy = document.getElementById('aulao-privacy');

  const errName = document.getElementById('err-aulao-name');
  const errEmail = document.getElementById('err-aulao-email');
  const errPhone = document.getElementById('err-aulao-phone');
  const errPrivacy = document.getElementById('err-aulao-privacy');

  const alertError = document.getElementById('form-alert-error');
  const alertErrorMsg = document.getElementById('form-alert-error-msg');
  const submitBtn = document.getElementById('submit-btn');
  const submitSpinner = document.getElementById('submit-spinner');
  const successScreen = document.getElementById('success-screen');
  const fallbackLink = document.getElementById('aulao-fallback-link');

  const next1 = document.getElementById('next-1');
  const next2 = document.getElementById('next-2');
  const prev2 = document.getElementById('prev-2');
  const prev3 = document.getElementById('prev-3');

  function setFieldState(field, errEl, valid) {
    if (field) field.classList.toggle('error', !valid);
    if (errEl) errEl.classList.toggle('visible', !valid);
    return valid;
  }

  function goToStep(step) {
    document.querySelectorAll('#aulao-form .form-step').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.step) === step);
    });
    document.querySelectorAll('#timeline .timeline__step').forEach((el) => {
      const s = Number(el.dataset.step);
      el.classList.toggle('active', s === step);
      el.classList.toggle('done', s < step);
      const dot = el.querySelector('.timeline__dot');
      if (dot) dot.textContent = s < step ? '✓' : String(s);
    });
    const fill = document.getElementById('timeline-fill');
    if (fill) fill.style.width = `${((step - 1) / 2) * 100}%`;
    const counter = document.getElementById('step-counter');
    if (counter) counter.textContent = `Passo ${step} de 3`;
  }

  async function loadActiveCampaign() {
    try {
      const sb = getSupabaseClient();
      const { data, error } = await sb
        .from('campaigns')
        .select('id, name, title, description, image_url')
        .eq('is_active', true)
        .eq('type', 'aulao')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        activeCampaign = data;
        if (heroTitleHL && data.title) heroTitleHL.textContent = data.title.toUpperCase();
        if (heroDesc && data.description) heroDesc.textContent = data.description;
        if (heroBadge && data.name) heroBadge.textContent = `${data.name} · Vagas Abertas`;
        if (heroImage && data.image_url) {
          heroImage.src = data.image_url;
          heroImage.alt = data.title || data.name;
        }
      }
    } catch (err) {
      console.warn('[OE] Could not fetch campaign for aulao:', err);
    }
  }

  function buildWhatsAppUrl(payload) {
    const dest = String(APP_CONFIG.whatsappDestinationNumber || '5581983059925').replace(/\D/g, '');
    const campName = activeCampaign?.name || activeCampaign?.title || 'Aulão Especial';
    const msg = [
      `Olá! Meu nome é ${payload.name}.`,
      '',
      `Acabei de me inscrever no ${campName}!`,
      `E-mail: ${payload.email}`,
      `WhatsApp: ${payload.phone}`,
      '',
      'Gostaria de confirmar minha inscrição e receber o meu ingresso para as aulas abertas!',
    ].join('\n');

    return `https://wa.me/${dest}?text=${encodeURIComponent(msg)}`;
  }

  function setupForm() {
    if (fPhone) {
      fPhone.addEventListener('input', () => {
        fPhone.value = formatPhoneBR(fPhone.value);
      });
    }

    if (next1) {
      next1.addEventListener('click', () => {
        if (setFieldState(fName, errName, Validate.name(fName.value))) goToStep(2);
      });
    }
    if (next2) {
      next2.addEventListener('click', () => {
        if (setFieldState(fEmail, errEmail, Validate.email(fEmail.value))) goToStep(3);
      });
    }
    if (prev2) prev2.addEventListener('click', () => goToStep(1));
    if (prev3) prev3.addEventListener('click', () => goToStep(2));

    if (fName) fName.addEventListener('blur', () => setFieldState(fName, errName, Validate.name(fName.value)));
    if (fEmail) fEmail.addEventListener('blur', () => setFieldState(fEmail, errEmail, Validate.email(fEmail.value)));
    if (fPhone) fPhone.addEventListener('blur', () => setFieldState(fPhone, errPhone, Validate.phone(fPhone.value)));
    if (fPrivacy) fPrivacy.addEventListener('change', () => setFieldState(fPrivacy, errPrivacy, fPrivacy.checked));

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      let ok = true;
      if (!setFieldState(fName, errName, Validate.name(fName.value))) { goToStep(1); return; }
      if (!setFieldState(fEmail, errEmail, Validate.email(fEmail.value))) { goToStep(2); return; }
      if (!setFieldState(fPhone, errPhone, Validate.phone(fPhone.value))) ok = false;
      if (!setFieldState(fPrivacy, errPrivacy, fPrivacy.checked)) ok = false;

      if (!ok) return;

      if (!checkRateLimit('aulao-submit', 15)) {
        if (alertErrorMsg) alertErrorMsg.textContent = 'Aguarde alguns segundos antes de tentar novamente.';
        if (alertError) alertError.classList.add('visible');
        return;
      }

      isSubmitting = true;
      if (submitBtn) submitBtn.disabled = true;
      if (submitSpinner) submitSpinner.style.display = '';
      if (alertError) alertError.classList.remove('visible');

      const payload = {
        name: fName.value.trim(),
        email: fEmail.value.trim().toLowerCase(),
        phone: fPhone.value.trim(),
        campaign_id: activeCampaign?.id || null,
        origin: 'aulao',
        funnel_id: 'funil-aulao',
        entry_page: window.location.pathname || '/funil-aulao',
        privacy_consent: true,
      };

      try {
        const resp = await fetch(`${APP_CONFIG.edgeFunctionsUrl}/save-whatsapp-lead`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${APP_CONFIG.supabaseAnonKey}`,
            apikey: APP_CONFIG.supabaseAnonKey,
          },
          body: JSON.stringify(payload),
        });

        let result = null;
        try { result = await resp.json(); } catch (_) {}

        if (!resp.ok) {
          throw new Error(result?.error || `Erro ao registrar inscrição (${resp.status}).`);
        }

        const waUrl = buildWhatsAppUrl(payload);
        if (form) form.style.display = 'none';
        if (fallbackLink) fallbackLink.href = waUrl;
        if (successScreen) successScreen.classList.add('visible');

        setTimeout(() => {
          window.location.href = waUrl;
        }, 700);
      } catch (err) {
        console.error('[OE] Aulao funnel error:', err);
        if (alertErrorMsg) alertErrorMsg.textContent = err.message || 'Erro ao conectar. Tente novamente.';
        if (alertError) alertError.classList.add('visible');
      } finally {
        isSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitSpinner) submitSpinner.style.display = 'none';
      }
    });
  }

  async function init() {
    await loadActiveCampaign();
    setupForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
