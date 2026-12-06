(() => {
  'use strict';

  const names = { en: 'English', zh: '简体中文', ja: '日本語', fr: 'Français', ar: 'العربية' };
  const labels = { en: 'Language', zh: '语言', ja: '言語', fr: 'Langue', ar: 'اللغة' };
  const codes = new Set(window.ihatetoolLanguageCodes);
  const internal = new Set([
    'about', 'all-tools', 'business', 'contact', 'data', 'design', 'developer',
    'favorites', 'files', 'images', 'media', 'pdf', 'privacy', 'recent', 'security',
    'settings', 'social', 'text', 'tools', 'utilities', 'windows',
  ]);
  const local = location.hostname === 'appassets.androidplatform.net' ||
    (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && location.port === '43761');
  const excluded = 'script, style, noscript, svg, code, pre, kbd, samp, textarea, output, [contenteditable], [translate="no"], [data-user-content], [aria-live], [role="status"]';
  const textChanges = new WeakMap();
  const attributeChanges = new WeakMap();
  const translations = new Map();
  const textAttributes = ['aria-label', 'title', 'placeholder', 'alt'];
  const narrow = matchMedia('(max-width: 767px)');
  const originalTitle = document.title;
  const descriptions = [...document.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[property="og:title"],meta[name="twitter:description"],meta[name="twitter:title"]')]
    .map(element => [element, element.content]);
  let active, timer, generation = 0;
  let dictionary = {};
  let paintedLocale = false;
  let header;
  const layoutObserver = new ResizeObserver(positionMenu);

  function positionMenu() {
    const bounds = header?.getBoundingClientRect();
    menu.style.top = Math.max(4, (bounds?.top || 0) + 6) + 'px';
    const rtl = document.documentElement.dir === 'rtl';
    const left = rtl ? (bounds?.left || 0) + 6 : (bounds?.right || document.documentElement.clientWidth) - 48;
    menu.style.left = Math.max(0, left) + 'px';
  }

  function split(pathname) {
    const [, first, ...rest] = pathname.split('/');
    return codes.has(first) ? [first, '/' + rest.join('/')] : [null, pathname];
  }

  function localizedPath(code, pathname) {
    const [, path] = split(pathname);
    return '/' + code + (path.endsWith('/') ? path : path + '/');
  }

  function routeTarget(href, code) {
    const url = new URL(href, location.href);
    const [, path] = split(url.pathname);
    if (url.origin !== location.origin || (path !== '/' && !internal.has(path.split('/')[1]))) return null;
    if (path.split('/').some(segment => segment.includes('.'))) return null;
    url.pathname = localizedPath(code, path);
    return url;
  }

  const menu = document.createElement('details');
  menu.className = 'language-header locale-menu';
  menu.translate = false;
  const toggle = document.createElement('summary');
  toggle.className = 'locale-toggle';
  menu.append(toggle);
  const options = document.createElement('div');
  options.className = 'locale-options';
  const choices = Object.entries(names).map(([code, name]) => {
    const link = document.createElement('a');
    link.textContent = name;
    link.lang = code;
    link.dir = 'auto';
    link.hreflang = code;
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      menu.open = false;
      const url = new URL(link.href);
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      choose(code);
      toggle.focus();
    });
    options.append(link);
    return [code, link];
  });
  menu.append(options);

  function mount() {
    if (local) return;
    const [, route] = split(location.pathname);
    const main = document.getElementById('main');
    const toolHeader = route.startsWith('/tools/') ? main?.querySelector('header') : null;
    const infoHeader = document.querySelector('.info-header, body > header:not(.language-header)');
    const mobileHeader = document.querySelector('header[class*="md:hidden"] > a[href="/"]')?.parentElement;
    const railHeader = document.querySelector('aside[class*="sidebar-width"] > div:first-child');
    const target = toolHeader || infoHeader || (narrow.matches ? mobileHeader : railHeader);
    if (!menu.isConnected) document.body.append(menu);
    if (header !== target) {
      layoutObserver.disconnect();
      header = target;
      if (header) layoutObserver.observe(header);
    }
    positionMenu();
    for (const [code, link] of choices) {
      const url = new URL(location.href);
      url.pathname = localizedPath(code, url.pathname);
      if (link.href !== url.href) link.href = url.href;
    }
  }

  function translation(value) {
    const trimmed = value.trim();
    if (!trimmed || !Object.hasOwn(dictionary, trimmed)) return value;
    return value.replace(trimmed, dictionary[trimmed]);
  }

  window.ihatetoolTranslateUi = translation;
  window.ihatetoolLocalizedPage = href => {
    const [code] = split(location.pathname);
    return code ? routeTarget(href, code)?.href : undefined;
  };

  function attribute(element, name) {
    const value = element.getAttribute(name);
    if (!value || (name === 'title' && element.matches('abbr'))) return;
    const known = attributeChanges.get(element) || {};
    const source = known[name]?.painted === value ? known[name].source : value;
    const painted = translation(source);
    if (value !== painted) {
      known[name] = { source, painted };
      attributeChanges.set(element, known);
      element.setAttribute(name, painted);
    }
  }

  function applyDocumentLanguage() {
    if (!active) return;
    const root = document.documentElement;
    const language = active === 'zh' ? 'zh-Hans' : active;
    const direction = active === 'ar' ? 'rtl' : 'ltr';
    if (root.lang !== language) root.lang = language;
    if (root.dir !== direction) root.dir = direction;
  }

  function paint() {
    applyDocumentLanguage();
    mount();
    if (local || (active === 'en' && !paintedLocale)) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.parentElement?.closest(excluded) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const value = node.data;
      const known = textChanges.get(node);
      const source = known?.painted === value ? known.source : value;
      const painted = translation(source);
      if (value !== painted) {
        textChanges.set(node, { source, painted });
        node.data = painted;
      }
    }
    for (const element of document.querySelectorAll(textAttributes.map(name => '[' + name + ']').join(','))) {
      if (!element.closest(excluded)) for (const name of textAttributes) attribute(element, name);
    }
    document.title = translation(originalTitle);
    for (const [element, value] of descriptions) element.content = translation(value);
    paintedLocale = active !== 'en';
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(paint, 70);
  }

  async function choose(code) {
    const current = ++generation;
    active = code;
    applyDocumentLanguage();
    toggle.textContent = code.toUpperCase();
    positionMenu();
    toggle.setAttribute('aria-label', labels[code]);
    toggle.title = labels[code];
    for (const [choice, link] of choices) {
      if (choice === code) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    dictionary = {};
    if (code !== 'en') {
      if (!translations.has(code)) {
        translations.set(code, fetch('/locales/' + code + '.json').then(response => {
          if (!response.ok) throw new Error('Bundled translation unavailable');
          return response.json();
        }).catch(() => {
          translations.delete(code);
          return {};
        }));
      }
      const loaded = await translations.get(code);
      if (current !== generation) return;
      dictionary = loaded;
    }
    schedule();
  }

  function init() {
    if (local) return;
    if (location.origin === 'https://ihatetool.site' || location.hostname.endsWith('.workers.dev')) {
      const visitors = document.createElement('script');
      visitors.src = '/visitor-counter.js';
      document.head.append(visitors);
    }
    if (location.origin === 'https://ihatetool.site' &&
        !document.querySelector('script[src="/analytics.js"]')) {
      const config = document.createElement('script');
      config.src = '/analytics-config.js';
      config.addEventListener('load', () => {
        const script = document.createElement('script');
        script.src = '/analytics.js';
        document.head.append(script);
      }, { once: true });
      document.head.append(config);
    }
    mount();
    choose(split(location.pathname)[0] || 'en');
    new MutationObserver(() => {
      applyDocumentLanguage();
      positionMenu();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
    narrow.addEventListener('change', mount);
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, { passive: true });
    window.addEventListener('popstate', () => choose(split(location.pathname)[0] || 'en'));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        toggle.focus();
      }
    });
    window.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!menu.contains(event.target)) menu.open = false;
      const link = event.target.closest?.('a[href]');
      const [locale] = split(location.pathname);
      if (!locale || !link || menu.contains(link) || link.hasAttribute('download') ||
          (link.target && link.target !== '_self') || link.getAttribute('href').startsWith('#')) return;
      const destination = routeTarget(link.href, locale);
      if (!destination || split(new URL(link.href).pathname)[0]) return;
      event.preventDefault();
      event.stopPropagation();
      location.assign(destination);
    }, true);
    new MutationObserver(records => {
      if (!menu.isConnected || records.some(record => {
        if (menu.contains(record.target)) return false;
        if (record.type === 'characterData') return textChanges.get(record.target)?.painted !== record.target.data;
        if (record.type === 'attributes') return attributeChanges.get(record.target)?.[record.attributeName]?.painted !== record.target.getAttribute(record.attributeName);
        return record.target !== document.title;
      })) schedule();
    }).observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: textAttributes,
    });
  }

  if (document.readyState === 'complete') init();
  else window.addEventListener('load', init, { once: true });
})();
