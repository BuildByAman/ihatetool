(() => {
  'use strict';

  if (location.origin !== 'https://ihatetool.site') return;
  const config = window.ihatetoolAnalytics || {};
  const google = /^G-[A-Z0-9]{6,20}$/.test(config.googleMeasurementId) ? config.googleMeasurementId : '';
  const clarity = /^[a-z0-9]{5,24}$/i.test(config.clarityProjectId) ? config.clarityProjectId : '';
  if (!google && !clarity) return;

  const key = 'ihatetool-analytics-consent';
  let choice = '';
  try { choice = localStorage.getItem(key) || ''; } catch {}
  let started = false;

  function load(src) {
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    document.head.append(script);
  }

  function start() {
    if (started) return;
    started = true;
    if (google) {
      window.dataLayer = window.dataLayer || [];
      function gtag() { window.dataLayer.push(arguments); }
      window.gtag = gtag;
      gtag('consent', 'default', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
      gtag('js', new Date());
      gtag('config', google, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      let previous = '';
      function pageView() {
        const current = location.origin + location.pathname;
        if (current === previous) return;
        gtag('set', { page_location: current, page_referrer: previous, page_title: 'ihatetool' });
        gtag('event', 'page_view', { page_location: current, page_referrer: previous, page_title: 'ihatetool' });
        previous = current;
      }
      pageView();
      if (window.navigation) window.navigation.addEventListener('currententrychange', pageView);
      else {
        for (const key of ['pushState', 'replaceState']) {
          const change = history[key];
          history[key] = function (...args) {
            const result = change.apply(this, args);
            pageView();
            return result;
          };
        }
        window.addEventListener('popstate', pageView);
      }
      load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(google));
    }
    if (clarity) {
      document.body.setAttribute('data-clarity-mask', 'true');
      window.clarity = function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
      load('https://www.clarity.ms/tag/' + encodeURIComponent(clarity));
    }
  }

  function save(value) {
    choice = value;
    try { localStorage.setItem(key, value); } catch {}
  }

  function showOptions() {
    const panel = document.createElement('section');
    panel.className = 'analytics-panel';
    panel.setAttribute('aria-label', 'Optional analytics');
    const description = document.createElement('p');
    description.textContent = 'Choose whether to allow website analytics.';
    panel.append(description);
    const makeButton = (label, value) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        save(value);
        panel.remove();
        if (value === 'allow') {
          if (!started) start();
          else {
            if (google) window.gtag('consent', 'update', { analytics_storage: 'granted' });
            if (clarity) window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
          }
        }
        else if (started) {
          if (google) window['ga-disable-' + google] = true;
          if (clarity) window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
          location.reload();
        }
      });
      return button;
    };
    panel.append(makeButton('Allow analytics', 'allow'), makeButton('Decline', 'decline'));
    document.body.append(panel);
    panel.querySelector('button').focus();
  }

  if (choice !== 'decline') start();
  const settings = document.querySelector('[data-analytics-settings]');
  if (settings) {
    settings.hidden = false;
    settings.addEventListener('click', () => {
      const existing = document.querySelector('.analytics-panel');
      if (existing) existing.querySelector('button').focus();
      else showOptions();
    });
  }
})();
