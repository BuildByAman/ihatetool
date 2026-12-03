(() => {
  'use strict';

  const languageKey = 'ihatetool-language';
  const codes = new Set(window.ihatetoolLanguageCodes);
  const ui = {
    hi: {'Home':'होम','All tools':'सभी टूल','Settings':'सेटिंग्स','Recent':'हाल के','Favorites':'पसंदीदा','Contact':'संपर्क','Privacy':'गोपनीयता','About':'परिचय','Windows':'विंडोज़','Search tools':'टूल खोजें','Language':'भाषा','Apply':'लागू करें','Quick actions':'त्वरित कार्रवाइयाँ','Browse':'ब्राउज़ करें','Open a file':'फ़ाइल खोलें'},
    es: {'Home':'Inicio','All tools':'Todas las herramientas','Settings':'Configuración','Recent':'Recientes','Favorites':'Favoritos','Contact':'Contacto','Privacy':'Privacidad','About':'Acerca de','Windows':'Windows','Search tools':'Buscar herramientas','Language':'Idioma','Apply':'Aplicar','Quick actions':'Acciones rápidas','Browse':'Explorar','Open a file':'Abrir un archivo'},
    fr: {'Home':'Accueil','All tools':'Tous les outils','Settings':'Paramètres','Recent':'Récents','Favorites':'Favoris','Contact':'Contact','Privacy':'Confidentialité','About':'À propos','Windows':'Windows','Search tools':'Rechercher des outils','Language':'Langue','Apply':'Appliquer','Quick actions':'Actions rapides','Browse':'Parcourir','Open a file':'Ouvrir un fichier'},
  };
  const textOriginal = new WeakMap();
  const cache = new Map();
  let active = 'en';
  let generation = 0;
  let scanTimer;
  let scanRunning = false;
  let scanQueued = false;
  let catalog;

  const offline = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    && location.port === '43761';
  const pageRoots = new Set([
    'about', 'all-tools', 'business', 'contact', 'data', 'design', 'developer',
    'favorites', 'files', 'images', 'media', 'pdf', 'privacy', 'recent', 'security',
    'settings', 'social', 'text', 'tools', 'utilities', 'windows',
  ]);

  function splitPath(pathname) {
    const [, prefix, ...parts] = pathname.split('/');
    return codes.has(prefix)
      ? { language: prefix, path: '/' + parts.join('/') }
      : { language: null, path: pathname };
  }

  function readLanguage() {
    if (!offline) return splitPath(location.pathname).language || 'en';
    try {
      const saved = localStorage.getItem(languageKey);
      return codes.has(saved) ? saved : 'en';
    } catch { return 'en'; }
  }

  function localizedPath(code, pathname) {
    const { path } = splitPath(pathname);
    return '/' + code + (path.endsWith('/') ? path : path + '/');
  }

  const display = new Intl.DisplayNames(['en'], { type: 'language' });
  const toolbar = document.createElement('header');
  toolbar.className = 'language-header';
  toolbar.setAttribute('aria-label', 'Page language');
  toolbar.setAttribute('translate', 'no');
  const label = document.createElement('label');
  label.textContent = 'Language';
  label.htmlFor = 'ihatetool-language';
  const select = document.createElement('select');
  select.id = label.htmlFor;
  const ordered = [...codes].filter(code => code !== 'en').sort((a, b) => display.of(a).localeCompare(display.of(b), 'en'));
  for (const code of ['en', ...ordered]) {
    const option = document.createElement('option');
    option.value = code;
    option.textContent = display.of(code);
    option.lang = 'en';
    select.append(option);
  }
  select.value = readLanguage();
  const apply = document.createElement('button');
  apply.type = 'button';
  apply.textContent = 'Apply';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  status.className = 'language-status';
  toolbar.append(status, label, select, apply);
  document.body.append(toolbar);
  document.documentElement.classList.add('has-language-header');

  function translateableRoots() {
    const main = document.getElementById('main') || document.querySelector('main');
    const route = splitPath(location.pathname).path;
    const roots = [...document.querySelectorAll('aside[data-language-nav], aside[aria-label="Main navigation"], body > header:not(.language-header), nav[aria-label="Primary"], dialog[aria-label="Browse tools"]')];
    if (!main) return roots;
    if (route.startsWith('/tools/')) {
      const controls = main.querySelectorAll('button, label, legend, [role="tab"], [role="menuitem"]');
      return [...roots, ...main.querySelectorAll('h1, nav[aria-label="Breadcrumb"], section[data-cat]'), ...controls];
    }
    if (/^\/(recent|favorites)\/?$/.test(route)) return [...roots, ...main.querySelectorAll('h1')];
    if (route === '/') {
      const publicSections = [...main.querySelectorAll('.workspace-dashboard > section')]
        .filter(section => !['Your workspace', 'ihatetool'].includes(section.getAttribute('aria-label')));
      return [...roots, ...publicSections, ...main.querySelectorAll('h1, h2, h3, .workspace-file-drop button, .workspace-search, footer')];
    }
    return [...roots, main];
  }

  function outsideUserData(node) {
    const parent = node.parentElement;
    return parent && !parent.closest('script,style,noscript,select,input,textarea,output,pre,code,[contenteditable],[translate="no"],[data-analytics-settings],.language-header');
  }

  function collect() {
    const found = new Set();
    for (const root of translateableRoots()) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (outsideUserData(node) && /\p{L}/u.test(node.data) && node.data.trim().length <= 1500) found.add(node);
      }
    }
    return found;
  }

  function original(node) {
    const last = textOriginal.get(node);
    if (last && (node.data === last.applied || node.data === last.source)) return last.source;
    textOriginal.set(node, { source: node.data, applied: node.data });
    return node.data;
  }

  async function translateText(source) {
    if (active === 'en') return source;
    const value = source.trim();
    if (!value || /^(https?:\/\/|mailto:|ihatetool$)/i.test(value) || /@\S+\.\S+/.test(value)) return source;
    const fallback = ui[active]?.[value];
    if (fallback) return source.replace(value, fallback);
    if (!catalog) {
      catalog = fetch('/language-catalog.json').then(response => {
        if (!response.ok) throw new Error('Translation catalog unavailable');
        return response.json();
      }).then(phrases => new Set(phrases)).catch(() => new Set());
    }
    const language = active;
    if (!(await catalog).has(value) || active !== language) return source;
    const key = language + '\0' + value;
    if (!cache.has(key)) {
      cache.set(key, fetch('/api/language', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, text: value }),
      }).then(async response => {
        if (response.status === 400) return value;
        if (!response.ok) throw new Error('Translation unavailable');
        const result = await response.json();
        return typeof result.text === 'string' ? result.text : value;
      }).catch(() => {
        if (active === language) status.textContent = 'Some translations are unavailable. Select Apply to retry.';
        return value;
      }));
    }
    return source.replace(value, await cache.get(key));
  }

  async function scan() {
    if (scanRunning) { scanQueued = true; return; }
    scanRunning = true;
    try {
      const attempt = generation;
      const nodes = [...collect()];
      for (let offset = 0; offset < nodes.length && attempt === generation; offset += 8) {
        await Promise.all(nodes.slice(offset, offset + 8).map(async node => {
          const source = original(node);
          const before = node.data;
          const applied = await translateText(source);
          if (attempt !== generation || !node.isConnected || node.data !== before) return;
          textOriginal.set(node, { source, applied });
          if (before !== applied) node.data = applied;
        }));
      }
    } finally {
      scanRunning = false;
      if (scanQueued) {
        scanQueued = false;
        queueScan();
      }
    }
  }

  function queueScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 120);
  }

  async function choose(code, fromClick) {
    const attempt = ++generation;
    active = code;
    document.documentElement.lang = code;
    label.textContent = ui[code]?.Language || 'Language';
    apply.textContent = ui[code]?.Apply || 'Apply';
    status.textContent = '';
    cache.clear();
    if (fromClick && offline) {
      try { localStorage.setItem(languageKey, code); } catch {}
    } else if (fromClick) {
      const path = localizedPath(code, location.pathname);
      if (path !== location.pathname) {
        history.replaceState(history.state, '', path + location.search + location.hash);
      }
    }
    // Prior outstanding requests cannot write text after a language switch.
    if (attempt === generation) queueScan();
  }

  const desktopNav = document.querySelector('aside[aria-label="Main navigation"]');
  if (desktopNav) desktopNav.dataset.languageNav = '';
  apply.addEventListener('click', () => choose(select.value, true));
  window.addEventListener('popstate', () => {
    const language = readLanguage();
    select.value = language;
    if (language !== active) choose(language, false);
  });

  // A full page navigation keeps the static export's client router on its original paths.
  window.addEventListener('click', event => {
    if (offline || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    if (link.getAttribute('href').startsWith('#')) return;

    const current = splitPath(location.pathname);
    const target = new URL(link.href, location.href);
    const destination = splitPath(target.pathname);
    if (!current.language || target.origin !== location.origin || destination.language) return;
    if (destination.path !== '/' && !pageRoots.has(destination.path.split('/')[1])) return;
    if (destination.path.split('/').some(segment => segment.includes('.'))) return;
    target.pathname = localizedPath(current.language, destination.path);
    event.preventDefault();
    event.stopPropagation();
    location.assign(target);
  }, true);
  new MutationObserver(records => {
    if (!toolbar.isConnected) document.body.append(toolbar);
    if (active !== 'en' && records.some(record => {
      if (toolbar.contains(record.target)) return false;
      const known = textOriginal.get(record.target);
      return record.type === 'childList' || known?.applied !== record.target.data;
    })) queueScan();
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
  if (select.value !== 'en') choose(select.value, false);
})();
