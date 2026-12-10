/**
 * OFICINA DE ESTUDOS — Rastreamento (GTM / Meta Pixel)
 *
 * - O Google Tag Manager (GTM-PD4LQDZ) só é carregado depois que o visitante
 *   clica em "Aceitar Todos" no aviso de cookies (LGPD). Quem escolhe
 *   "Apenas Essenciais" não é rastreado.
 * - Os funis chamam OETracking.lead('<funil>', { interest }) quando o cadastro
 *   é concluído. Isso envia o evento "oe_lead" ao dataLayer, que no GTM dispara
 *   o evento Lead do pixel do Meta. Nenhum dado pessoal (nome, e-mail,
 *   telefone) é enviado ao dataLayer.
 */
(function () {
  'use strict';

  var GTM_ID = 'GTM-PD4LQDZ';
  var CONSENT_KEY = 'oe_cookie_consent_v1';
  var loaded = false;

  window.dataLayer = window.dataLayer || [];

  function hasMarketingConsent() {
    try {
      var raw = localStorage.getItem(CONSENT_KEY);
      return raw ? JSON.parse(raw).analytics === true : false;
    } catch (_) {
      return false;
    }
  }

  function loadGTM() {
    if (loaded || !hasMarketingConsent()) return;
    loaded = true;
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    var first = document.getElementsByTagName('script')[0];
    first.parentNode.insertBefore(s, first);
  }

  function eventId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'oe-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  window.OETracking = {
    loadIfConsented: loadGTM,
    lead: function (funnel, extra) {
      var data = {
        event: 'oe_lead',
        oe_funnel: funnel || 'desconhecido',
        oe_interest: (extra && extra.interest) || null,
        event_id: eventId(),
      };
      window.dataLayer.push(data);
    },
  };

  // Carrega o GTM quando o visitante aceita os cookies (evento disparado por cookies.js)
  document.addEventListener('oe:consent', loadGTM);
  loadGTM();
})();
