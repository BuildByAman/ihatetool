(() => {
  'use strict';

  const allowedPages = new Set(['/about/', '/contact/', '/privacy/', '/windows/']);
  if (location.origin !== 'https://ihatetool.site' || !allowedPages.has(location.pathname)) return;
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
        analytics_storage: choice === 'allow' ? 'granted' : 'denied',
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
      gtag('event', 'page_view', { page_location: location.origin + location.pathname });
      load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(google));
    }
    if (clarity) {
      window.clarity = function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: choice === 'allow' ? 'granted' : 'denied' });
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
    description.textContent = 'Allow optional analytics on public information pages? Tool workspaces are excluded.';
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
