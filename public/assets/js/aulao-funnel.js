/**
 * OFICINA DE ESTUDOS — Funil Aulão
 * - Lê a campanha ativa do Supabase (título, descrição, imagem)
 * - Coleta dados do aluno em 5 etapas:
 *   1. Nome completo
 *   2. WhatsApp com DDD
 *   3. E-mail
 *   4. Qual aula deseja participar (SSA 1 ou SSA 2)
 *   5. Horário da turma (Sábado 8h30 às 13h ou Ter/Qui 18h45 às 21h, com regras de vagas) + LGPD
 * - Salva o lead no Supabase com origem "aulao" e vínculo com a campanha
 * - Redireciona automaticamente para o WhatsApp com mensagem personalizada
 */
(function () {
  'use strict';

  let activeCampaign = null;
  let dynamicSchedules = null;
  let isSubmitting = false;

  let selectedSSA = '';
  let selectedSchedule = '';

  // DOM
  const heroTitleHL = document.getElementById('hero-title-highlight');
  const heroDesc    = document.getElementById('hero-desc');
  const heroBadge   = document.getElementById('hero-badge-text');
  const heroImage   = document.getElementById('hero-image');

  const form        = document.getElementById('aulao-form');
  const fName       = document.getElementById('aulao-name');
  const fPhone      = document.getElementById('aulao-phone');
  const fEmail      = document.getElementById('aulao-email');
  const fPrivacy    = document.getElementById('aulao-privacy');

  const errName     = document.getElementById('err-aulao-name');
  const errPhone    = document.getElementById('err-aulao-phone');
  const errEmail    = document.getElementById('err-aulao-email');
  const errSSA      = document.getElementById('err-aulao-ssa');
  const errSchedule = document.getElementById('err-aulao-schedule');
  const errPrivacy  = document.getElementById('err-aulao-privacy');

  const scheduleGrid = document.getElementById('choice-aulao-schedule');

  const alertError    = document.getElementById('form-alert-error');
  const alertErrorMsg = document.getElementById('form-alert-error-msg');
  const submitBtn     = document.getElementById('submit-btn');
  const submitSpinner = document.getElementById('submit-spinner');
  const successScreen = document.getElementById('success-screen');
  const fallbackLink  = document.getElementById('aulao-fallback-link');

  const next1 = document.getElementById('next-1');
  const next2 = document.getElementById('next-2');
  const next3 = document.getElementById('next-3');
  const next4 = document.getElementById('next-4');

  const prev2 = document.getElementById('prev-2');
  const prev3 = document.getElementById('prev-3');
  const prev4 = document.getElementById('prev-4');
  const prev5 = document.getElementById('prev-5');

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
    if (fill) fill.style.width = `${((step - 1) / 4) * 100}%`;
    const counter = document.getElementById('step-counter');
    if (counter) counter.textContent = `Passo ${step} de 5`;

    if (step === 5) {
      renderScheduleOptions();
    }
  }

  function renderScheduleOptions() {
    if (!scheduleGrid) return;

    const dbList = dynamicSchedules && selectedSSA && Array.isArray(dynamicSchedules[selectedSSA]) && dynamicSchedules[selectedSSA].length
      ? dynamicSchedules[selectedSSA]
      : null;

    if (dbList) {
      const currentItem = dbList.find((item) => item.schedule_key === selectedSchedule);
      if (currentItem && currentItem.is_full) {
        selectedSchedule = '';
      }

      scheduleGrid.innerHTML = dbList.map((item) => {
        if (item.is_full) {
          const badgeHtml = item.badge_text ? `<span class="choice-badge-lotado">🔴 ${item.badge_text}</span>` : '';
          return `
            <div class="choice-card disabled" style="cursor:not-allowed;" title="Turma lotada">
              <span class="choice-card__title">${item.title}</span>
              <span class="choice-card__sub">${item.subtitle || ''}</span>
              ${badgeHtml}
            </div>
          `;
        }
        const badgeHtml = item.badge_text ? `<span class="choice-badge-aberto">🟢 ${item.badge_text}</span>` : '';
        return `
          <button type="button" class="choice-card ${selectedSchedule === item.schedule_key ? 'selected' : ''}" data-value="${item.schedule_key}">
            <span class="choice-card__title">${item.title}</span>
            <span class="choice-card__sub">${item.subtitle || ''}</span>
            ${badgeHtml}
          </button>
        `;
      }).join('');
    } else {
      if (selectedSSA === 'ssa_2' && selectedSchedule === 'sabado_0830_1300') {
        selectedSchedule = '';
      }

      if (selectedSSA === 'ssa_2') {
        scheduleGrid.innerHTML = `
          <div class="choice-card disabled" style="cursor:not-allowed;" title="Turma do sábado lotada para SSA 2">
            <span class="choice-card__title">Sábado: 8h30 às 13h</span>
            <span class="choice-card__sub">Turma do sábado encerrada para SSA 2.</span>
            <span class="choice-badge-lotado">🔴 Turma lotada para SSA 2</span>
          </div>
          <button type="button" class="choice-card ${selectedSchedule === 'ter_qui_1845_2100' ? 'selected' : ''}" data-value="ter_qui_1845_2100">
            <span class="choice-card__title">Terça e quinta: 18h45 às 21h</span>
            <span class="choice-card__sub">Vagas disponíveis na turma noturna para SSA 2.</span>
            <span class="choice-badge-aberto">🟢 Vagas abertas para SSA 2</span>
          </button>
        `;
      } else {
        // SSA 1: Both Saturday and Weekday are available
        scheduleGrid.innerHTML = `
          <button type="button" class="choice-card ${selectedSchedule === 'sabado_0830_1300' ? 'selected' : ''}" data-value="sabado_0830_1300">
            <span class="choice-card__title">Sábado: 8h30 às 13h</span>
            <span class="choice-card__sub">Aulão presencial intensivo no sábado</span>
            <span class="choice-badge-aberto">🟢 Vagas abertas para SSA 1</span>
          </button>
          <button type="button" class="choice-card ${selectedSchedule === 'ter_qui_1845_2100' ? 'selected' : ''}" data-value="ter_qui_1845_2100">
            <span class="choice-card__title">Terça e quinta: 18h45 às 21h</span>
            <span class="choice-card__sub">Aulão no período da noite durante a semana</span>
            <span class="choice-badge-aberto">🟢 Vagas abertas para SSA 1</span>
          </button>
        `;
      }
    }

    scheduleGrid.querySelectorAll('.choice-card:not(.disabled)').forEach((btn) => {
      btn.addEventListener('click', () => {
        scheduleGrid.querySelectorAll('.choice-card').forEach((c) => c.classList.remove('selected'));
        btn.classList.add('selected');
        selectedSchedule = btn.dataset.value;
        if (errSchedule) errSchedule.classList.remove('visible');
      });
    });
  }

  async function loadClassSchedules() {
    try {
      const sb = getSupabaseClient();
      const { data, error } = await sb
        .from('class_schedules')
        .select('stage, schedule_key, title, subtitle, badge_text, is_full, sort_order')
        .eq('funnel_type', 'aulao')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      if (data && data.length) {
        dynamicSchedules = { ssa_1: [], ssa_2: [] };
        data.forEach((row) => {
          if (dynamicSchedules[row.stage]) {
            dynamicSchedules[row.stage].push(row);
          }
        });
      }
    } catch (err) {
      console.warn('[OE] Could not fetch class_schedules for aulao, using defaults:', err);
    }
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
    const ssaText = payload.school_year_2027 === 'ssa_2' ? 'SSA 2' : 'SSA 1';
    const matchedDb = dynamicSchedules?.[payload.school_year_2027]?.find((item) => item.schedule_key === payload.class_schedule);
    const scheduleText = matchedDb?.title
      || (payload.class_schedule === 'ter_qui_1845_2100'
        ? 'Terça e quinta (18h45 às 21h)'
        : 'Sábado (8h30 às 13h)');

    const msg = [
      `Olá! Meu nome é ${payload.name}.`,
      '',
      `Acabei de me inscrever no ${campName}!`,
      `Aula: ${ssaText}`,
      `Horário: ${scheduleText}`,
      `WhatsApp: ${payload.phone}`,
      `E-mail: ${payload.email}`,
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

    // Step 1: Nome
    if (next1) {
      next1.addEventListener('click', () => {
        if (setFieldState(fName, errName, Validate.name(fName.value))) goToStep(2);
      });
    }

    // Step 2: WhatsApp
    if (next2) {
      next2.addEventListener('click', () => {
        if (setFieldState(fPhone, errPhone, Validate.phone(fPhone.value))) goToStep(3);
      });
    }

    // Step 3: E-mail
    if (next3) {
      next3.addEventListener('click', () => {
        if (setFieldState(fEmail, errEmail, Validate.email(fEmail.value))) goToStep(4);
      });
    }

    // Step 4: SSA Selection Cards
    document.querySelectorAll('#choice-aulao-ssa .choice-card').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('#choice-aulao-ssa .choice-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedSSA = card.dataset.value;
        if (errSSA) errSSA.classList.remove('visible');
      });
    });

    if (next4) {
      next4.addEventListener('click', () => {
        if (!selectedSSA) {
          if (errSSA) errSSA.classList.add('visible');
          return;
        }
        if (errSSA) errSSA.classList.remove('visible');
        goToStep(5);
      });
    }

    // Back buttons
    if (prev2) prev2.addEventListener('click', () => goToStep(1));
    if (prev3) prev3.addEventListener('click', () => goToStep(2));
    if (prev4) prev4.addEventListener('click', () => goToStep(3));
    if (prev5) prev5.addEventListener('click', () => goToStep(4));

    // Blur validations
    if (fName) fName.addEventListener('blur', () => setFieldState(fName, errName, Validate.name(fName.value)));
    if (fPhone) fPhone.addEventListener('blur', () => setFieldState(fPhone, errPhone, Validate.phone(fPhone.value)));
    if (fEmail) fEmail.addEventListener('blur', () => setFieldState(fEmail, errEmail, Validate.email(fEmail.value)));
    if (fPrivacy) fPrivacy.addEventListener('change', () => setFieldState(fPrivacy, errPrivacy, fPrivacy.checked));

    // Form Submit (Step 5)
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      let ok = true;
      if (!setFieldState(fName, errName, Validate.name(fName.value))) { goToStep(1); return; }
      if (!setFieldState(fPhone, errPhone, Validate.phone(fPhone.value))) { goToStep(2); return; }
      if (!setFieldState(fEmail, errEmail, Validate.email(fEmail.value))) { goToStep(3); return; }
      if (!selectedSSA) { goToStep(4); return; }

      if (!selectedSchedule) {
        if (errSchedule) errSchedule.classList.add('visible');
        ok = false;
      } else {
        if (errSchedule) errSchedule.classList.remove('visible');
      }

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
        interest: 'ssa',
        school_year_2027: selectedSSA,
        class_schedule: selectedSchedule,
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
          console.warn('[OE] Erro da Edge Function ao salvar lead, redirecionando para WhatsApp:', result);
        }

        if (window.OETracking) window.OETracking.lead('aulao', { interest: payload.interest });
        const waUrl = buildWhatsAppUrl(payload);
        if (form) form.style.display = 'none';
        if (fallbackLink) fallbackLink.href = waUrl;
        if (successScreen) successScreen.classList.add('visible');

        setTimeout(() => {
          window.location.href = waUrl;
        }, 700);
      } catch (err) {
        console.error('[OE] Aulao funnel error:', err);
        // Fallback resiliente: nunca trava o lead se houver erro de rede ou banco
        if (window.OETracking) window.OETracking.lead('aulao', { interest: payload.interest });
        const waUrl = buildWhatsAppUrl(payload);
        if (form) form.style.display = 'none';
        if (fallbackLink) fallbackLink.href = waUrl;
        if (successScreen) successScreen.classList.add('visible');

        setTimeout(() => {
          window.location.href = waUrl;
        }, 500);
      } finally {
        isSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitSpinner) submitSpinner.style.display = 'none';
      }
    });
  }

  async function init() {
    await Promise.all([loadActiveCampaign(), loadClassSchedules()]);
    setupForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
