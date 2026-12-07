(() => {
  'use strict';

  const endpoint = '/api/visitors';
  const key = 'ihatetool-visitor-id';
  const labels = { en: 'Total visitors', zh: '访客总数', ja: '総訪問者数', fr: 'Visiteurs au total', ar: 'إجمالي الزوار' };
  const badge = document.createElement('p');
  badge.className = 'visitor-count';
  badge.translate = false;
  const number = document.createElement('strong');
  const label = document.createElement('span');
  badge.append(number, ' ', label);

  let total;
  let visitor;
  let registered = false;
  let activeRequest;

  try {
    visitor = localStorage.getItem(key);
    if (!visitor) {
      localStorage.setItem(key, crypto.randomUUID());
      visitor = localStorage.getItem(key);
    }
    registered = localStorage.getItem(key + '-counted') === visitor;
  } catch {
    // A browser without persistent storage can read the total.
  }

  function placeBadge() {
    const path = location.pathname.match(/^\/(?:(en|zh|ja|fr|ar)\/)?$/);
    const hero = path && (document.querySelector('.start-intro h1') || document.querySelector('.workspace-dashboard h1'));
    if (!hero || !total) {
      if (badge.isConnected) badge.remove();
      return;
    }
    const language = path[1] || 'en';
    const value = new Intl.NumberFormat(language).format(total);
    if (number.textContent !== value) number.textContent = value;
    if (label.textContent !== labels[language]) label.textContent = labels[language];
    if (badge.parentElement !== hero.parentElement) (hero.nextElementSibling || hero).after(badge);
  }

  function refresh() {
    if (activeRequest || document.hidden) return;
    const write = visitor && !registered;
    if (!write && !/^\/(?:(en|zh|ja|fr|ar)\/)?$/.test(location.pathname)) return;
    activeRequest = fetch(endpoint, write
      ? { method: 'POST', headers: { 'X-Visitor-ID': visitor } }
      : { cache: 'no-store' })
      .then(async response => {
        if (!response.ok) return;
        const { count } = await response.json();
        if (!Number.isSafeInteger(count) || count < 0) return;
        total = count;
        if (write) {
          registered = true;
          try { localStorage.setItem(key + '-counted', visitor); } catch {}
        }
        placeBadge();
      }).catch(() => {}).finally(() => { activeRequest = null; });
  }

  let placementQueued = false;
  new MutationObserver(() => {
    if (placementQueued) return;
    placementQueued = true;
    requestAnimationFrame(() => {
      placementQueued = false;
      placeBadge();
    });
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', refresh);
  if (window.navigation) window.navigation.addEventListener('currententrychange', refresh);
  window.setInterval(refresh, 15000);
  refresh();
})();
