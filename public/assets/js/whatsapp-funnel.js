/**
 * OFICINA DE ESTUDOS — Funil de Captação WhatsApp
 * Questionário condicional em 5 etapas:
 * 1. Dados pessoais (Nome, WhatsApp, E-mail + LGPD)
 * 2. Caminho: ENEM ou SSA
 * 3. Ano escolar em 2027 (condicional)
 * 4. Modalidade: Online ou Presencial
 * 5. Rede de ensino (ordem condicional)
 * -> Salva no Supabase (save-whatsapp-lead) -> Redireciona para wa.me
 */
(function () {
  'use strict';

  const YEAR_OPTIONS = {
    enem: [
      { value: 'concluiu', label: 'Concluí o Ensino Médio' },
      { value: '1_ano', label: '1º ano' },
      { value: '2_ano', label: '2º ano' },
      { value: '3_ano', label: '3º ano' },
    ],
    ssa: [
      { value: 'ssa_1', label: 'SSA 1' },
      { value: 'ssa_2', label: 'SSA 2' },
    ],
  };

  const NETWORK_OPTIONS = {
    enem: [
      { value: 'publica', label: 'Estudante de rede pública' },
      { value: 'particular', label: 'Estudante de rede particular' },
    ],
    ssa: [
      { value: 'particular', label: 'Estudante de rede particular' },
      { value: 'publica', label: 'Estudante de rede pública' },
    ],
  };

  const YEAR_LABELS = {
    concluiu: 'Concluí o Ensino Médio',
    ssa_1: 'SSA 1',
    ssa_2: 'SSA 2',
    '9_ano': '9º ano',
    '1_ano': '1º ano',
    '2_ano': '2º ano',
    '3_ano': '3º ano',
  };

  const SCHEDULE_OPTIONS = {
    ssa_1: [
      {
        value: 'sabado_0830_1200',
        label: 'Sábado — 08h30 às 12h',
        sub: 'Turma presencial de sábado pela manhã',
        disabled: false,
      },
      {
        value: 'ter_qui_1845_2100',
        label: 'Terças e Quintas — 18h45 às 21h',
        sub: 'Turma noturna durante a semana',
        disabled: false,
      },
    ],
    ssa_2: [
      {
        value: 'sabado_0830_1200',
        label: 'Sábado — 08h30 às 12h',
        sub: 'Turma de sábado (Turma lotada)',
        badge: 'TURMA LOTADA',
        disabled: true,
      },
      {
        value: 'ter_qui_1845_2100',
        label: 'Terças e Quintas — 18h45 às 21h',
        sub: 'Vagas disponíveis na turma noturna',
        disabled: false,
      },
    ],
    default: [
      {
        value: 'ter_qui_1845_2100',
        label: 'Terças e Quintas — 18h45 às 21h',
        sub: 'Turma regular durante a semana',
        disabled: false,
      },
      {
        value: 'sabado_0830_1200',
        label: 'Sábado — 08h30 às 12h',
        sub: 'Aulas aos sábados pela manhã',
        disabled: false,
      },
      {
        value: 'a_definir',
        label: 'A combinar / Consultar opções',
        sub: 'Verificar disponibilidade com o consultor pedagógico',
        disabled: false,
      },
    ],
  };

  const SCHEDULE_LABELS = {
    sabado_0830_1200: 'Sábado (08h30 às 12h)',
    ter_qui_1845_2100: 'Terças e Quintas (18h45 às 21h)',
    a_definir: 'A combinar com a coordenação',
  };

  const MODALITY_LABELS = {
    online: 'ONLINE',
    presencial: 'PRESENCIAL',
  };

  const NETWORK_LABELS = {
    publica: 'PÚBLICA',
    particular: 'PARTICULAR',
  };

  const state = {
    step: 1,
    interest: '',
    school_year_2027: '',
    class_schedule: '',
    modality: '',
    school_network: '',
    isSubmitting: false,
  };

  const form = document.getElementById('wa-funnel-form');
  const fName = document.getElementById('wa-name');
  const fPhone = document.getElementById('wa-phone');
  const fEmail = document.getElementById('wa-email');
  const fPrivacy = document.getElementById('wa-privacy');

  const errName = document.getElementById('err-wa-name');
  const errPhone = document.getElementById('err-wa-phone');
  const errEmail = document.getElementById('err-wa-email');
  const errPrivacy = document.getElementById('err-wa-privacy');
  const errInterest = document.getElementById('err-wa-interest');
  const errYear = document.getElementById('err-wa-year');
  const errSchedule = document.getElementById('err-wa-schedule');
  const errModality = document.getElementById('err-wa-modality');
  const errNetwork = document.getElementById('err-wa-network');

  const alertError = document.getElementById('wa-alert-error');
  const alertErrorMsg = document.getElementById('wa-alert-error-msg');
  const submitBtn = document.getElementById('wa-submit-btn');
  const submitSpinner = document.getElementById('wa-submit-spinner');
  const successScreen = document.getElementById('wa-success-screen');
  const fallbackLink = document.getElementById('wa-fallback-link');

  function setFieldState(field, errEl, valid) {
    if (field) field.classList.toggle('error', !valid);
    if (errEl) errEl.classList.toggle('visible', !valid);
    return valid;
  }

  function goToStep(step) {
    state.step = step;
    const total = 5;
    document.querySelectorAll('.form-step').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.step) === step);
    });
    document.querySelectorAll('#wa-timeline .timeline__step').forEach((el) => {
      const s = Number(el.dataset.step);
      el.classList.toggle('active', s === step);
      el.classList.toggle('done', s < step);
      const dot = el.querySelector('.timeline__dot');
      if (dot) dot.textContent = s < step ? '✓' : String(s);
    });
    const fill = document.getElementById('wa-timeline-fill');
    if (fill) fill.style.width = `${((step - 1) / (total - 1)) * 100}%`;
    const counter = document.getElementById('wa-step-counter');
    if (counter) counter.textContent = `Passo ${step} de ${total}`;
    const bar = document.getElementById('wa-timeline');
    if (bar) bar.setAttribute('aria-valuenow', String(step));
  }

  function renderChoiceButtons(containerId, options, selectedValue, onSelect) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = options
      .map(
        (opt) => `
      <button type="button" class="choice-card ${selectedValue === opt.value ? 'selected' : ''} ${opt.disabled ? 'disabled' : ''}" data-value="${opt.value}" ${opt.disabled ? 'disabled' : ''}>
        <span class="choice-card__title">${opt.label}</span>
        ${opt.sub ? `<span class="choice-card__sub">${opt.sub}</span>` : ''}
        ${opt.badge ? `<span class="choice-badge-lotado">${opt.badge}</span>` : ''}
      </button>`
      )
      .join('');

    container.querySelectorAll('.choice-card:not(.disabled)').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.choice-card').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        onSelect(btn.dataset.value);
      });
    });
  }

  function setupStaticChoices(containerId, onSelect) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.choice-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.choice-card').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        onSelect(btn.dataset.value);
      });
    });
  }

  function validateStep1() {
    let ok = true;
    if (!setFieldState(fName, errName, Validate.name(fName.value))) ok = false;
    if (!setFieldState(fPhone, errPhone, Validate.phone(fPhone.value))) ok = false;
    if (!setFieldState(fEmail, errEmail, Validate.email(fEmail.value))) ok = false;
    if (!setFieldState(fPrivacy, errPrivacy, fPrivacy.checked)) ok = false;
    return ok;
  }

  function buildRedirectUrl(payload) {
    const dest = String(APP_CONFIG.whatsappDestinationNumber || '').replace(/\D/g, '');
    const isSSA = payload.interest === 'ssa';
    const msg = [
      `Olá! Meu nome é ${payload.name}.`,
      '',
      `Tenho interesse no ${payload.interest.toUpperCase()}.`,
      isSSA
        ? `Etapa: ${YEAR_LABELS[payload.school_year_2027] || payload.school_year_2027}.`
        : `Ano escolar: ${YEAR_LABELS[payload.school_year_2027] || payload.school_year_2027}.`,
      isSSA && payload.class_schedule
        ? `Horário preferencial: ${SCHEDULE_LABELS[payload.class_schedule] || payload.class_schedule}.`
        : '',
      !isSSA && payload.modality
        ? `Modalidade: ${MODALITY_LABELS[payload.modality] || payload.modality}.`
        : '',
      `Rede de ensino: ${NETWORK_LABELS[payload.school_network] || payload.school_network}.`,
      '',
      'Gostaria de saber mais sobre as turmas e matrícula!',
    ].filter(Boolean).join('\n');

    return `https://wa.me/${dest}?text=${encodeURIComponent(msg)}`;
  }

  function setLoading(loading) {
    state.isSubmitting = loading;
    if (!submitBtn) return;
    submitBtn.disabled = loading;
    const txt = submitBtn.querySelector('.btn-text');
    if (txt) txt.style.opacity = loading ? '0' : '';
    if (submitSpinner) submitSpinner.style.display = loading ? '' : 'none';
  }

  function showError(msg) {
    if (alertErrorMsg) alertErrorMsg.textContent = msg;
    if (alertError) alertError.classList.add('visible');
  }

  function hideError() {
    if (alertError) alertError.classList.remove('visible');
  }

  async function loadClassSchedules() {
    try {
      const sb = getSupabaseClient();
      const { data, error } = await sb
        .from('class_schedules')
        .select('stage, schedule_key, title, subtitle, badge_text, is_full, sort_order')
        .eq('funnel_type', 'whatsapp')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      if (data && data.length) {
        const grouped = { ssa_1: [], ssa_2: [] };
        data.forEach((row) => {
          if (grouped[row.stage]) {
            grouped[row.stage].push({
              value: row.schedule_key,
              label: row.title,
              sub: row.subtitle || '',
              badge: row.is_full ? (row.badge_text || 'TURMA LOTADA') : '',
              disabled: !!row.is_full,
            });
            SCHEDULE_LABELS[row.schedule_key] = row.title;
          }
        });
        if (grouped.ssa_1.length) SCHEDULE_OPTIONS.ssa_1 = grouped.ssa_1;
        if (grouped.ssa_2.length) SCHEDULE_OPTIONS.ssa_2 = grouped.ssa_2;
      }
    } catch (err) {
      console.warn('[OE] Could not fetch class_schedules for whatsapp, using defaults:', err);
    }
  }

  function init() {
    loadClassSchedules();
    if (fPhone) {
      fPhone.addEventListener('input', () => {
        fPhone.value = formatPhoneBR(fPhone.value);
      });
    }

    if (fName) fName.addEventListener('blur', () => setFieldState(fName, errName, Validate.name(fName.value)));
    if (fPhone) fPhone.addEventListener('blur', () => setFieldState(fPhone, errPhone, Validate.phone(fPhone.value)));
    if (fEmail) fEmail.addEventListener('blur', () => setFieldState(fEmail, errEmail, Validate.email(fEmail.value)));
    if (fPrivacy) fPrivacy.addEventListener('change', () => setFieldState(fPrivacy, errPrivacy, fPrivacy.checked));

    // Step 2 choice: ENEM / SSA
    setupStaticChoices('choice-interest', (val) => {
      if (state.interest !== val) {
        state.interest = val;
        state.school_year_2027 = '';
        state.class_schedule = '';
        state.modality = '';
        state.school_network = '';
      }
      errInterest?.classList.remove('visible');
    });

    // Step 4 choice: Online / Presencial (apenas no caminho ENEM)
    setupStaticChoices('choice-modality', (val) => {
      state.modality = val;
      errModality?.classList.remove('visible');
    });

    // Navigation buttons
    document.getElementById('wa-next-1')?.addEventListener('click', () => {
      if (validateStep1()) goToStep(2);
    });

    document.getElementById('wa-prev-2')?.addEventListener('click', () => goToStep(1));
    document.getElementById('wa-next-2')?.addEventListener('click', () => {
      if (!state.interest) {
        errInterest?.classList.add('visible');
        return;
      }
      const labelYear = document.getElementById('label-choice-year');
      const step3Label = document.getElementById('timeline-step-3-label');
      const step4Label = document.getElementById('timeline-step-4-label');

      if (state.interest === 'ssa') {
        if (labelYear) labelYear.innerHTML = 'Você quer se preparar para qual SSA? <span class="required">*</span>';
        if (step3Label) step3Label.textContent = 'Etapa';
        if (step4Label) step4Label.textContent = 'Horário';
      } else {
        if (labelYear) labelYear.innerHTML = 'Qual será seu ano na escola em 2027? <span class="required">*</span>';
        if (step3Label) step3Label.textContent = 'Ano';
        if (step4Label) step4Label.textContent = 'Modalidade';
      }

      renderChoiceButtons('choice-year', YEAR_OPTIONS[state.interest], state.school_year_2027, (val) => {
        state.school_year_2027 = val;
        errYear?.classList.remove('visible');
      });
      renderChoiceButtons('choice-network', NETWORK_OPTIONS[state.interest], state.school_network, (val) => {
        state.school_network = val;
        errNetwork?.classList.remove('visible');
      });
      goToStep(3);
    });

    document.getElementById('wa-prev-3')?.addEventListener('click', () => goToStep(2));
    document.getElementById('wa-next-3')?.addEventListener('click', () => {
      if (!state.school_year_2027) {
        errYear?.classList.add('visible');
        return;
      }

      const gSchedule = document.getElementById('group-step-4-schedule');
      const gModality = document.getElementById('group-step-4-modality');

      if (state.interest === 'ssa') {
        // Mostra seleção de horários
        if (gSchedule) gSchedule.style.display = '';
        if (gModality) gModality.style.display = 'none';

        const scheduleOptions = SCHEDULE_OPTIONS[state.school_year_2027] || SCHEDULE_OPTIONS.default;
        renderChoiceButtons('choice-schedule', scheduleOptions, state.class_schedule, (val) => {
          state.class_schedule = val;
          errSchedule?.classList.remove('visible');
        });
      } else {
        // Mostra seleção de modalidade (Online / Presencial)
        if (gSchedule) gSchedule.style.display = 'none';
        if (gModality) gModality.style.display = '';
      }

      goToStep(4);
    });

    document.getElementById('wa-prev-4')?.addEventListener('click', () => goToStep(3));
    document.getElementById('wa-next-4')?.addEventListener('click', () => {
      if (state.interest === 'ssa') {
        if (!state.class_schedule) {
          errSchedule?.classList.add('visible');
          return;
        }
      } else {
        if (!state.modality) {
          errModality?.classList.add('visible');
          return;
        }
      }
      goToStep(5);
    });

    document.getElementById('wa-prev-5')?.addEventListener('click', () => goToStep(4));

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.isSubmitting) return;
      hideError();

      if (!validateStep1()) { goToStep(1); return; }
      if (!state.interest) { goToStep(2); errInterest?.classList.add('visible'); return; }
      if (!state.school_year_2027) { goToStep(3); errYear?.classList.add('visible'); return; }

      if (state.interest === 'ssa') {
        if (!state.class_schedule) { goToStep(4); errSchedule?.classList.add('visible'); return; }
      } else {
        if (!state.modality) { goToStep(4); errModality?.classList.add('visible'); return; }
      }

      if (!state.school_network) {
        goToStep(5);
        errNetwork?.classList.add('visible');
        return;
      }

      if (!checkRateLimit('wa-funnel-submit', 15)) {
        showError('Aguarde alguns segundos antes de enviar novamente.');
        return;
      }

      setLoading(true);

      const payload = {
        name: fName.value.trim(),
        phone: fPhone.value.trim(),
        email: fEmail.value.trim().toLowerCase(),
        interest: state.interest,
        school_year_2027: state.school_year_2027,
        class_schedule: state.interest === 'ssa' ? state.class_schedule : null,
        modality: state.interest === 'enem' ? state.modality : null,
        school_network: state.school_network,
        entry_page: window.location.pathname || '/funil-captacao-whatsapp',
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
          showError(result?.error || `Erro ao salvar cadastro (${resp.status}).`);
          return;
        }

        if (window.OETracking) window.OETracking.lead('whatsapp', { interest: payload.interest });

        const waUrl = buildRedirectUrl(payload);
        if (form) form.style.display = 'none';
        if (fallbackLink) fallbackLink.href = waUrl;
        if (successScreen) successScreen.classList.add('visible');

        // Redirect after DB confirmation
        setTimeout(() => {
          window.location.href = waUrl;
        }, 700);
      } catch (err) {
        console.error('[OE] WhatsApp funnel submit error:', err);
        showError('Erro de conexão ao salvar seus dados. Tente novamente.');
      } finally {
        setLoading(false);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
