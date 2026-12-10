/**
 * OFICINA DE ESTUDOS — Funil Formulário Editável (formu.oficinadeestudos.com)
 * - Carrega a campanha ativa do tipo 'formu' no Supabase
 * - Renderiza os campos customizados (text, tel, email, number, textarea, select, radio)
 * - Salva o lead em save-whatsapp-lead com origin='formu' e custom_answers
 * - Monta a mensagem do WhatsApp substituindo {variaveis} e redireciona para wa.me
 */
(function () {
  'use strict';

  let activeCampaign = null;
  let fields = [];
  let radioValues = {};
  let isSubmitting = false;

  const badgeEl      = document.getElementById('formu-badge');
  const headingEl    = document.getElementById('formu-heading');
  const descEl       = document.getElementById('formu-desc');
  const formuCard    = document.getElementById('formu-card');
  const emptyCard    = document.getElementById('empty-state-card');
  const fieldsWrap   = document.getElementById('dynamic-fields-container');
  const form         = document.getElementById('custom-funnel-form');
  const fPrivacy     = document.getElementById('formu-privacy');
  const errPrivacy   = document.getElementById('err-formu-privacy');
  const alertError   = document.getElementById('form-alert-error');
  const alertMsg     = document.getElementById('form-alert-error-msg');
  const submitBtn    = document.getElementById('submit-btn');
  const submitText   = document.getElementById('submit-btn-text');
  const submitSpin   = document.getElementById('submit-spinner');
  const successEl    = document.getElementById('success-screen');
  const fallbackLink = document.getElementById('formu-fallback-link');

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderFields() {
    if (!fieldsWrap) return;

    fieldsWrap.innerHTML = fields.map((f) => {
      const reqMark = f.required !== false ? '<span class="required">*</span>' : '';
      const id = `field-${f.key}`;
      const errId = `err-${f.key}`;

      if (f.type === 'select') {
        const opts = (f.options || []).map((o) =>
          `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`
        ).join('');
        return `
          <div class="form-group">
            <label for="${id}">${escapeHtml(f.label)} ${reqMark}</label>
            <select id="${id}" data-key="${escapeHtml(f.key)}" class="form-control">
              <option value="">${escapeHtml(f.placeholder || 'Selecione uma opção...')}</option>
              ${opts}
            </select>
            <span class="form-error-msg" id="${errId}" role="alert">Selecione uma opção válida.</span>
          </div>
        `;
      }

      if (f.type === 'radio') {
        const cards = (f.options || []).map((o) => `
          <button type="button" class="choice-card" data-key="${escapeHtml(f.key)}" data-value="${escapeHtml(o)}">
            <span class="choice-card__title">${escapeHtml(o)}</span>
          </button>
        `).join('');
        return `
          <div class="form-group">
            <label>${escapeHtml(f.label)} ${reqMark}</label>
            <div class="choice-grid" id="${id}">${cards}</div>
            <span class="form-error-msg" id="${errId}" role="alert">Selecione uma opção para continuar.</span>
          </div>
        `;
      }

      if (f.type === 'textarea') {
        return `
          <div class="form-group">
            <label for="${id}">${escapeHtml(f.label)} ${reqMark}</label>
            <textarea id="${id}" data-key="${escapeHtml(f.key)}" class="form-control" rows="3" placeholder="${escapeHtml(f.placeholder || '')}"></textarea>
            <span class="form-error-msg" id="${errId}" role="alert">Preencha este campo.</span>
          </div>
        `;
      }

      const inputType = ['tel', 'email', 'number'].includes(f.type) ? f.type : 'text';
      const errText = f.type === 'email'
        ? 'Informe um e-mail válido.'
        : f.type === 'tel'
          ? 'Informe um WhatsApp válido com DDD.'
          : 'Preencha este campo.';

      return `
        <div class="form-group">
          <label for="${id}">${escapeHtml(f.label)} ${reqMark}</label>
          <input type="${inputType}" id="${id}" data-key="${escapeHtml(f.key)}" class="form-control" placeholder="${escapeHtml(f.placeholder || '')}" />
          <span class="form-error-msg" id="${errId}" role="alert">${errText}</span>
        </div>
      `;
    }).join('');

    // Máscara de telefone e eventos de radio
    fields.forEach((f) => {
      if (f.type === 'tel') {
        const el = document.getElementById(`field-${f.key}`);
        if (el) {
          el.addEventListener('input', () => {
            el.value = formatPhoneBR(el.value);
          });
        }
      }
      if (f.type === 'radio') {
        const grid = document.getElementById(`field-${f.key}`);
        const errEl = document.getElementById(`err-${f.key}`);
        if (grid) {
          grid.querySelectorAll('.choice-card').forEach((btn) => {
            btn.addEventListener('click', () => {
              grid.querySelectorAll('.choice-card').forEach((c) => c.classList.remove('selected'));
              btn.classList.add('selected');
              radioValues[f.key] = btn.dataset.value;
              if (errEl) errEl.classList.remove('visible');
            });
          });
        }
      }
    });
  }

  function buildWhatsAppUrl(answers) {
    const dest = String(APP_CONFIG.whatsappDestinationNumber || '5581983059925').replace(/\D/g, '');
    let msg = activeCampaign?.whatsapp_template || 'Olá! Acabei de preencher o formulário no site.';

    // Substitui {respostas} por lista formatada
    const formattedList = fields
      .map((f) => `${f.label}: ${answers[f.key] || '—'}`)
      .join('\n');
    msg = msg.replace(/\{respostas\}/gi, formattedList);

    // Substitui cada {chave}
    Object.keys(answers).forEach((key) => {
      const val = answers[key] || '';
      const regex = new RegExp(`\\{${key}\\}`, 'gi');
      msg = msg.replace(regex, val);
    });

    return `https://wa.me/${dest}?text=${encodeURIComponent(msg.trim())}`;
  }

  function extractCoreLeadFields(answers) {
    let name = '';
    let email = '';
    let phone = '';

    fields.forEach((f) => {
      const val = (answers[f.key] || '').trim();
      if (!val) return;
      const k = f.key.toLowerCase();
      if (!email && (f.type === 'email' || k.includes('email'))) {
        email = val.toLowerCase();
      } else if (!phone && (f.type === 'tel' || k.includes('telefone') || k.includes('whatsapp') || k.includes('celular'))) {
        phone = val;
      } else if (!name && (k === 'nome' || k.includes('nome') || k.includes('name'))) {
        name = val;
      }
    });

    return {
      name: name || 'Lead Formulário',
      email,
      phone,
    };
  }

  async function loadActiveCampaign() {
    try {
      const sb = getSupabaseClient();
      const { data, error } = await sb
        .from('campaigns')
        .select('id, name, title, description, cta_text, form_fields, whatsapp_template')
        .eq('is_active', true)
        .eq('type', 'formu')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        if (headingEl) headingEl.textContent = 'FORMULÁRIO INDISPONÍVEL';
        if (descEl) descEl.textContent = 'No momento não há nenhuma campanha ativa.';
        if (emptyCard) emptyCard.style.display = '';
        return false;
      }

      activeCampaign = data;
      fields = Array.isArray(data.form_fields) ? data.form_fields : [];

      if (badgeEl && data.name) badgeEl.textContent = data.name;
      if (headingEl && data.title) headingEl.textContent = data.title.toUpperCase();
      if (descEl && data.description) descEl.textContent = data.description;
      if (submitText && data.cta_text) submitText.textContent = data.cta_text;
      document.title = `${data.title || 'Formulário'} — Oficina de Estudos`;

      if (formuCard) formuCard.style.display = '';
      renderFields();
      return true;
    } catch (err) {
      console.error('[OE] Erro ao carregar campanha formu:', err);
      if (headingEl) headingEl.textContent = 'ERRO AO CARREGAR';
      if (emptyCard) emptyCard.style.display = '';
      return false;
    }
  }

  function setupSubmit() {
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      let ok = true;
      const answers = {};

      fields.forEach((f) => {
        const errEl = document.getElementById(`err-${f.key}`);
        let val = '';
        let fieldEl = null;

        if (f.type === 'radio') {
          val = (radioValues[f.key] || '').trim();
        } else {
          fieldEl = document.getElementById(`field-${f.key}`);
          val = fieldEl ? fieldEl.value.trim() : '';
        }

        let valid = true;
        if (f.required !== false && !val) {
          valid = false;
        } else if (val && f.type === 'email' && !Validate.email(val)) {
          valid = false;
        } else if (val && f.type === 'tel' && !Validate.phone(val)) {
          valid = false;
        }

        if (fieldEl) fieldEl.classList.toggle('error', !valid);
        if (errEl) errEl.classList.toggle('visible', !valid);
        if (!valid) ok = false;

        answers[f.label || f.key] = val;
        answers[f.key] = val;
      });

      if (!fPrivacy?.checked) {
        if (errPrivacy) errPrivacy.classList.add('visible');
        ok = false;
      } else {
        if (errPrivacy) errPrivacy.classList.remove('visible');
      }

      if (!ok) return;

      if (!checkRateLimit('formu-submit', 10)) {
        if (alertMsg) alertMsg.textContent = 'Aguarde alguns segundos antes de tentar novamente.';
        if (alertError) alertError.classList.add('visible');
        return;
      }

      isSubmitting = true;
      if (submitBtn) submitBtn.disabled = true;
      if (submitSpin) submitSpin.style.display = '';
      if (alertError) alertError.classList.remove('visible');

      // Monta objeto limpo apenas com chave -> valor para salvar em custom_answers
      const cleanCustomAnswers = {};
      fields.forEach((f) => {
        cleanCustomAnswers[f.label || f.key] = answers[f.key] || '';
      });

      const core = extractCoreLeadFields(answers);
      const payload = {
        name: core.name,
        email: core.email,
        phone: core.phone,
        campaign_id: activeCampaign?.id || null,
        origin: 'formu',
        funnel_id: 'funil-formu',
        entry_page: window.location.pathname || '/funil-formu',
        privacy_consent: true,
        custom_answers: cleanCustomAnswers,
      };

      const waUrl = buildWhatsAppUrl(answers);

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

        if (!resp.ok) {
          console.warn('[OE] Erro ao registrar lead formu, redirecionando para WhatsApp.');
        }
      } catch (err) {
        console.warn('[OE] Erro de rede ao registrar lead formu, redirecionando para WhatsApp:', err);
      } finally {
        if (window.OETracking) window.OETracking.lead('formulario');
        if (form) form.style.display = 'none';
        if (fallbackLink) fallbackLink.href = waUrl;
        if (successEl) successEl.classList.add('visible');

        setTimeout(() => {
          window.location.href = waUrl;
        }, 600);

        isSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitSpin) submitSpin.style.display = 'none';
      }
    });
  }

  async function init() {
    await loadActiveCampaign();
    setupSubmit();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
