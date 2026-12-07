(() => {
  'use strict';

  const names = { en: 'English', zh: '简体中文', ja: '日本語', fr: 'Français', ar: 'العربية' };
  const labels = { en: 'Language', zh: '语言', ja: '言語', fr: 'Langue', ar: 'اللغة' };
  const topLabels = { en: 'Back to top', zh: '返回顶部', ja: 'ページ上部へ', fr: 'Retour en haut', ar: 'العودة إلى الأعلى' };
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
  const originalTitle = document.title;
  const descriptions = [...document.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[property="og:title"],meta[name="twitter:description"],meta[name="twitter:title"]')]
    .map(element => [element, element.content]);
  let active, timer, generation = 0;
  let dictionary = {};
  let paintedLocale = false;
  let masthead, siteFooter;
  const categories = [
    ['Images', '/images/'], ['PDF', '/pdf/'], ['Data', '/data/'], ['Developer', '/developer/'],
    ['Text', '/text/'], ['Design', '/design/'], ['Files', '/files/'], ['Utilities', '/utilities/'],
    ['Business', '/business/'], ['Social', '/social/'], ['Security', '/security/'], ['Media', '/media/'],
  ];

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

  function createMasthead() {
    const element = document.createElement('header');
    element.className = 'site-masthead';
    element.innerHTML = `
      <a class="masthead-brand" href="/" aria-label="ihatetool: home">
        <img src="/logo.png" width="32" height="32" alt="">
        <span translate="no">ihatetool</span>
      </a>
      <nav class="masthead-nav" aria-label="Website navigation">
        <a class="masthead-directory" href="/all-tools/">All tools</a>
        <details class="masthead-menu">
          <summary>Browse</summary>
          <div class="masthead-panel">
            <div class="masthead-panel-lead">
              <a href="/all-tools/">All tools</a>
              <a href="/favorites/">Favorites</a>
              <a href="/recent/">Recent</a>
            </div>
            <div class="masthead-categories">${categories.map(([label, href]) => `<a href="${href}">${label}</a>`).join('')}</div>
            <div class="masthead-panel-links">
              <a href="/settings/">Settings</a><a href="/contact/">Contact</a>
              <a href="https://buymeacoffee.com/amangautam">Buy Me a Coffee</a>
            </div>
          </div>
        </details>
      </nav>
      <button type="button" class="masthead-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>
        <span>Search</span>
      </button>`;
    element.querySelector('.masthead-search').addEventListener('click', () => {
      if (element.querySelector('.masthead-menu').open) element.querySelector('.masthead-menu').open = false;
      const control = document.querySelector('aside[aria-label] button.field');
      if (control) control.click();
      else location.assign(window.ihatetoolLocalizedPage?.('/all-tools/#query') || '/all-tools/#query');
    });
    element.querySelector('.masthead-menu').addEventListener('toggle', event => {
      if (event.currentTarget.open) menu.open = false;
    });
    if (document.querySelector('.info-browse')) {
      const sidebar = document.createElement('button');
      sidebar.type = 'button';
      sidebar.className = 'masthead-sidebar';
      sidebar.textContent = 'Browse tools';
      sidebar.addEventListener('click', () => {
        element.querySelector('.masthead-menu').open = false;
        document.querySelector('.info-browse')?.click();
      });
      element.querySelector('.masthead-panel-links').append(sidebar);
    }
    element.append(menu);
    return element;
  }

  function createSiteFooter() {
    const element = document.createElement('footer');
    element.className = 'site-end';
    element.innerHTML = `
      <div class="site-end-intro">
        <a class="site-end-brand" href="/" translate="no">ihatetool</a>
        <p>Local file processing.</p>
        <a class="site-end-install" href="https://apps.microsoft.com/detail/9P3RWFQ5TPCV"><span class="store-mark" aria-hidden="true"></span>Microsoft Store</a>
      </div>
      <nav class="site-end-directory" aria-label="Tools">
        <h2><a href="/all-tools/">All tools</a></h2>
        <div>${categories.map(([label, href]) => `<a href="${href}">${label}</a>`).join('')}</div>
      </nav>
      <nav class="site-end-support" aria-label="Support">
        <h2>Support</h2>
        <div><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/contact/">Contact</a><a href="https://buymeacoffee.com/amangautam" target="_blank" rel="noopener noreferrer">Buy Me a Coffee</a></div>
      </nav>
      <div class="site-end-meta">
        <p><span>Made by</span> <span translate="no">Aman Gautam</span></p>
        <a href="https://x.com/BuildByAman/" translate="no" dir="ltr">@BuildByAman</a>
        <a href="mailto:aman@ihatetool.site?subject=ihatetool" translate="no">aman@ihatetool.site</a>
        <a class="site-end-top" href="#main" translate="no"><span>Back to top</span> <span aria-hidden="true">↑</span></a>
      </div>`;
    element.querySelector('.site-end-top').addEventListener('click', event => {
      event.preventDefault();
      const main = document.getElementById('main');
      const scroller = main?.querySelector(':scope > div.h-full.overflow-y-auto') || main;
      scroller?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
      const brand = document.querySelector('.masthead-brand');
      brand?.focus({ preventScroll: true });
    });
    return element;
  }

  function mount() {
    if (local) return;
    const main = document.getElementById('main');
    if (!main) return;
    masthead ||= createMasthead();
    if (!masthead.isConnected) {
      const skipLink = document.querySelector('body > a[href="#main"]');
      if (skipLink) skipLink.after(masthead);
      else document.body.prepend(masthead);
    }
    document.body.classList.add('site-chrome-ready');
    const scroller = main.querySelector(':scope > div.h-full.overflow-y-auto') || main;
    siteFooter ||= createSiteFooter();
    const topLabel = siteFooter.querySelector('.site-end-top span');
    const topText = topLabels[split(location.pathname)[0]] || topLabels.en;
    if (topLabel.textContent !== topText) topLabel.textContent = topText;
    if (siteFooter.parentElement !== scroller || scroller.lastElementChild !== siteFooter) scroller.append(siteFooter);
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
    // The exported app hydrates the whole document. Let React claim the
    // workspace before inserting shared navigation or changing its text.
    const workspace = document.querySelector('body > div.h-dvh:has(> aside) #main');
    if (workspace && !Object.keys(workspace).some(key => key.startsWith('__reactFiber$'))) {
      requestAnimationFrame(init);
      return;
    }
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
    new MutationObserver(applyDocumentLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
    window.addEventListener('popstate', () => choose(split(location.pathname)[0] || 'en'));
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const openMenu = masthead?.querySelector('details[open]');
      if (!openMenu) return;
      openMenu.open = false;
      openMenu.querySelector('summary').focus();
    });
    window.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!menu.contains(event.target)) menu.open = false;
      const browse = masthead?.querySelector('.masthead-menu');
      if (browse?.open && !browse.contains(event.target)) browse.open = false;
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
