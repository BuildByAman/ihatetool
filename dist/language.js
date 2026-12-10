(() => {
  'use strict';

  let installPrompt;
  let installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installPrompt = null;
    document.querySelector('.studio-install')?.setAttribute('hidden', '');
    document.querySelector('.install-help')?.setAttribute('hidden', '');
  });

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
  if (local) document.documentElement.classList.add('embedded-workspace');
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
  let masthead, siteFooter, toolRail, toolBreadcrumb, toolDescription;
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

  function loadDictionary(code) {
    if (code === 'en') return Promise.resolve({});
    if (!translations.has(code)) {
      translations.set(code, fetch('/locales/' + code + '.json').then(response => {
        if (!response.ok) throw new Error('Bundled translation unavailable');
        return response.json();
      }).catch(error => {
        translations.delete(code);
        throw error;
      }));
    }
    return translations.get(code);
  }

  function warmDictionary(code) {
    loadDictionary(code).catch(() => {});
  }

  warmDictionary(split(location.pathname)[0] || 'en');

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
    link.addEventListener('pointerenter', () => warmDictionary(code));
    link.addEventListener('focus', () => warmDictionary(code));
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      menu.open = false;
      const drawer = masthead?.querySelector('.masthead-menu');
      if (drawer && matchMedia('(max-width: 1023px)').matches) drawer.open = false;
      const url = new URL(link.href);
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      choose(code);
      toggle.focus();
    });
    options.append(link);
    return [code, link];
  });
  menu.append(options);

  let directoryRequest;
  function readDirectory() {
    directoryRequest ||= fetch('/all-tools/').then(async response => {
      if (!response.ok) throw new Error('Directory unavailable');
      return new DOMParser().parseFromString(await response.text(), 'text/html');
    }).catch(error => {
      directoryRequest = undefined;
      throw error;
    });
    return directoryRequest;
  }

  function mountBrowseDrawer(element) {
    const details = element.querySelector('.masthead-menu');
    const drawer = element.querySelector('.masthead-panel');
    const rail = drawer.querySelector('.browse-rail');
    const results = drawer.querySelector('.browse-results');
    let selected = '/images/';
    let revision = 0;
    async function show(href) {
      selected = href;
      const current = ++revision;
      for (const button of rail.children) button.setAttribute('aria-pressed', String(button.value === href));
      const heading = document.createElement('h2');
      const mediaKind = /^\/(audio|video)\/$/.exec(href)?.[1];
      heading.textContent = featuredCategories.find(item => item.key === href.slice(1,-1))?.label || categories.find(([, path]) => path === href)?.[0] || 'Tools';
      const more = document.createElement('a');
      more.href = mediaKind ? '/#' + mediaKind + '-tools' : href;
      more.textContent = 'Browse category →';
      results.replaceChildren(heading, more);
      try {
        const catalog = await readDirectory();
        if (revision !== current) return;
        const group = catalog.querySelector('#catalog [data-category="' + (mediaKind ? 'media' : href.slice(1, -1)) + '"]');
        for (const entry of group?.querySelectorAll('li a') || []) {
          if (mediaKind && !belongsToMedia(entry, mediaKind)) continue;
          const link = document.createElement('a');
          link.href = entry.getAttribute('href');
          link.textContent = entry.textContent;
          results.append(link);
        }
      } catch {
        // The category link remains usable when the catalog is unavailable.
      }
    }
    const home = document.createElement('a');
    home.href = '/';
    home.setAttribute('aria-label', 'Home');
    home.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/></svg>';
    rail.append(home);
    for (const {label, href, key, icon} of featuredCategories) {
      const button = document.createElement('button');
      button.type = 'button';
      button.value = key === 'video' || key === 'audio' ? '/' + key + '/' : href;
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${label}</span>`;
      button.addEventListener('click', () => show(button.value));
      rail.append(button);
    }
    drawer.querySelector('.browse-close').addEventListener('click', () => {
      details.open = false;
      details.querySelector('summary').focus();
    });
    details.addEventListener('toggle', () => {
      if (details.open && matchMedia('(max-width: 1023px)').matches) show(selected);
    });
  }

  const themeIcon = '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 2.5a7.5 7.5 0 0 0 0 15z" fill="currentColor" stroke="none"/></svg>';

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
          <summary aria-label="Browse"><span>Browse</span><svg class="rail-book" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2v15"/></svg></summary>
          <div class="masthead-panel">
            <div class="browse-heading"><a href="/"><img src="/logo.png" width="28" height="28" alt="">ihatetool</a><button type="button" class="browse-close" aria-label="Close menu">×</button></div>
            <div class="browse-body"><div class="browse-rail"></div><div class="browse-results"></div></div>
            <div class="browse-donate"><strong>Keep it free</strong><a href="https://buymeacoffee.com/amangautam">Donate</a></div>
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
      </nav>`;
    element.querySelector('.masthead-menu').addEventListener('toggle', event => {
      if (event.currentTarget.open) menu.open = false;
    });
    const sidebar = document.createElement('button');
    sidebar.type = 'button';
    sidebar.className = 'masthead-sidebar';
    sidebar.textContent = 'Browse tools';
    sidebar.addEventListener('click', () => {
      element.querySelector('.masthead-menu').open = false;
      if (matchMedia('(min-width: 1024px)').matches) document.body.classList.toggle('wide-nav-open');
      else document.querySelector('.info-browse')?.click();
    });
    if (document.querySelector('.info-browse')) sidebar.classList.add('info-masthead-sidebar');
    element.querySelector('.masthead-panel-links').append(sidebar);
    const theme = document.createElement('button');
    theme.type = 'button';
    theme.className = 'masthead-theme';
    theme.setAttribute('aria-label', 'Toggle theme');
    theme.innerHTML = themeIcon;
    theme.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      const nativeToggle = document.querySelector('button[aria-label="Switch to ' + next + ' theme"]');
      if (nativeToggle) nativeToggle.click();
      else {
        try { localStorage.setItem('everything-theme', next); } catch {}
        document.documentElement.dataset.theme = next;
      }
    });
    const donate = document.createElement('a');
    donate.className = 'rail-donate';
    donate.href = 'https://buymeacoffee.com/amangautam';
    donate.setAttribute('aria-label', 'Buy Me a Coffee');
    donate.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M17 9h2a2 2 0 0 1 0 4h-2 M8 3v2m4-2v2"/></svg>';
    element.append(donate, theme, menu);
    mountBrowseDrawer(element);
    return element;
  }

  const featuredCategories = [
    {label: 'Photos', key: 'images', href: '/images/', icon: 'M3 4h18v16H3z M3 16l6-5 4 3 4-5 4 5', tools: [['Compress image','image-compress'],['Resize image','image-resize'],['Crop image','image-crop']]},
    {label: 'PDF', key: 'pdf', href: '/pdf/', icon: 'M6 3h8l4 4v14H6z M9 12h6m-6 4h6', tools: [['Sign PDF','pdf-sign'],['Merge PDF','pdf-merge'],['Compress PDF','pdf-compress']]},
    {label: 'Video', key: 'video', href: '/#video-tools', icon: 'M3 6h13v12H3z M16 10l5-3v10l-5-3', tools: [['Video to GIF','video-to-gif'],['Compress video','video-compress'],['Trim video','video-trim']]},
    {label: 'Audio', key: 'audio', href: '/#audio-tools', icon: 'M9 18V5l12-2v13 M9 18a3 2 0 1 1-6 0 3 2 0 0 1 6 0 M21 16a3 2 0 1 1-6 0 3 2 0 0 1 6 0', tools: [['Trim audio','audio-trimmer'],['Audio converter','audio-converter'],['Transcribe audio','audio-transcription']]},
  ];

  function belongsToMedia(entry, key) {
    const slug = entry.getAttribute('href').split('/').filter(Boolean).at(-1);
    return key === 'audio' ? /audio|^mp3-|^wav-/.test(slug) : /video|^mp4-|^gif-/.test(slug);
  }

  function createToolRail() {
    const rail = document.createElement('nav');
    rail.className = 'tool-rail';
    rail.setAttribute('aria-label', 'Tool categories');
    const categoryIcons = {
      Data: 'M3 4h18v16H3z M3 9h18M3 14h18M9 4v16',
      Developer: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-15-3 18',
      Text: 'M3 5h18M12 5v15m-4 0h8',
      Design: 'm4 20 2-6L17 3l4 4L10 18z',
      Files: 'M2 6h8l2 2h10v12H2z',
      Utilities: 'M20 3a6 6 0 0 0-8 8L3 20l2 2 9-9a6 6 0 0 0 7-8l-4 4-3-3z',
      Business: 'M3 7h18v14H3z M8 7V4h8v3M3 12q9 5 18 0',
      Social: 'M3 4h18v12H9l-6 5z M7 9h10',
      Security: 'M12 2l8 4v6q0 6-8 10-8-4-8-10V6z',
      Media: 'M3 4h18v16H3z M9 8l7 4-7 4z',
    };
    const otherStudios = categories.filter(([, href]) => !featuredCategories.some(item => item.href === href))
      .map(([label, href]) => ({label, href, icon: categoryIcons[label]}));
    const entries = [
      {label: 'Home', href: '/', icon: 'M3 11 12 4l9 7v9H3z M9 20v-7h6v7'},
      ...featuredCategories,
      ...otherStudios,
    ];
    for (const {label, href, icon} of entries) {
      const link = document.createElement('a');
      link.href = href;
      link.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${label}</span>`;
      link.title = label;
      link.dataset.railCategory = label.toLowerCase();
      rail.append(link);
    }
    const toggle = document.createElement('button');
    toggle.className = 'studio-panel-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-label', 'Toggle sidebar');
    toggle.setAttribute('aria-controls', 'studio-navigation');
    toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16"/></svg>';
    function expand(open) {
      document.body.classList.toggle('studio-folded', !open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    let open = true;
    try { open = localStorage.getItem('studio-panel') !== 'closed'; } catch {}
    expand(open);
    toggle.addEventListener('click', () => {
      const next = toggle.getAttribute('aria-expanded') !== 'true';
      expand(next);
      try { localStorage.setItem('studio-panel', next ? 'open' : 'closed'); } catch {}
    });
    rail.prepend(toggle);
    const panel = document.createElement('div');
    panel.id = 'studio-navigation';
    panel.innerHTML = `<div class="studio-panel-head"><strong translate="no">ihatetool</strong><p>File tools for your browser.</p></div>
      <a class="studio-find" href="/all-tools/#query">⌕　Search all tools…</a>
      <div class="studio-links"></div>`;
    const list = panel.querySelector('.studio-links');
    const folder = 'M3 6h7l2 2h9v12H3z';
    function row(label, href, icon, key) {
      const link = document.createElement('a');
      link.href = href;
      link.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${label}</span>`;
      if (key) link.dataset.studio = key;
      list.append(link);
    }
    row('Home', '/', entries[0].icon);
    row('Recent files', '/recent/', 'M4 9a8 8 0 1 1 0 6 M4 4v5h5 M12 7v5l4 2');
    row('Favorites', '/favorites/', 'm12 3 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z');
    const heading = document.createElement('h2');
    heading.textContent = 'Studios';
    list.append(heading);
    for (const item of [...featuredCategories].sort((a,b) => Number(b.key === 'pdf') - Number(a.key === 'pdf'))) {
      row(item.label, item.href, item.icon, item.key);
    }
    for (const {label, href, icon} of otherStudios) row(label, href, icon, href.split('/')[1]);
    row('All tools', '/all-tools/', folder);
    row('Settings', '/settings/', 'M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-8 0v6');
    const desktop = matchMedia('(min-width:1024px)');
    function placePanel() {
      if (desktop.matches) rail.append(panel);
      else masthead.querySelector('.browse-heading').after(panel);
    }
    placePanel();
    desktop.addEventListener('change', placePanel);
    readDirectory().then(source => {
      for (const link of list.querySelectorAll('[data-studio]')) {
        const key = link.dataset.studio;
        const media = key === 'video' || key === 'audio';
        const links = [...source.querySelectorAll(`#catalog [data-category="${media ? 'media' : key}"] li a`)];
        const count = document.createElement('small');
        count.textContent = String(media ? links.filter(entry => belongsToMedia(entry, key)).length : links.length);
        link.append(count);
      }
    }).catch(() => {});
    return rail;
  }

  function createSiteFooter() {
    const element = document.createElement('footer');
    element.className = 'site-end';
    element.innerHTML = `
      <div class="site-end-intro">
        <p><span class="footer-heart" aria-hidden="true">♡</span> ihatetool runs in your browser. Help keep it free.</p>
        <a class="site-end-donate" href="https://buymeacoffee.com/amangautam" target="_blank" rel="noopener noreferrer">Buy Me a Coffee</a>
      </div>
      <nav class="site-end-directory" aria-label="Tools">
        <div><a href="/all-tools/">All tools</a>${categories.map(([label, href]) => `<a href="${href}">${label}</a>`).join('')}</div>
      </nav>
      <nav class="site-end-support" aria-label="Support">
        <div><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/contact/">Contact</a>
        <a href="https://apps.microsoft.com/detail/9P3RWFQ5TPCV"><span class="store-mark" aria-hidden="true"></span>Microsoft Store</a>
        <a href="https://x.com/BuildByAman/" translate="no" dir="ltr">@BuildByAman</a></div>
      </nav>
      <section class="footer-featured" aria-labelledby="footer-featured-title">
        <h2 id="footer-featured-title">Featured on</h2>
        <div class="footer-badge-window"><div class="footer-badge-row">
          <a href="https://twelve.tools" target="_blank" rel="noopener noreferrer"><img src="/badges/twelve-tools-dark.svg" alt="Featured on Twelve Tools" width="200" height="54" loading="lazy"></a>
          <a href="https://nicklaunches.com/products/ihatetool/" target="_blank" rel="noopener noreferrer"><img src="/badges/nick-launches.png" alt="ihatetool on Nick Launches" width="244" height="56" loading="lazy"></a>
          <a href="https://thesaasdir.com/product/ihatetool?ref=badge" rel="dofollow"><img src="/badges/thesaasdir.svg" alt="Featured on TheSaaSDir" width="182" height="46" loading="lazy"></a>
          <a href="https://thedevtoolsdir.com/product/ihatetool?ref=badge" rel="dofollow"><img src="/badges/thedevtoolsdir.svg" alt="Featured on TheDevToolsDir" width="182" height="46" loading="lazy"></a>
          <a href="https://saaslineup.com/product/ihatetool?ref=badge" rel="dofollow"><img src="/badges/saaslineup.svg" alt="Featured on SaaSLineup" width="182" height="46" loading="lazy"></a>
        </div></div>
      </section>
      <div class="site-end-meta">
        <p><a href="/" translate="no">ihatetool</a> · <span>Made by</span> <span translate="no">Aman Gautam</span></p>
        <a href="mailto:aman@ihatetool.site?subject=ihatetool" translate="no">aman@ihatetool.site</a>
        <a class="site-end-top" href="#main" translate="no"><span>Back to top</span> <span aria-hidden="true">↑</span></a>
      </div>`;
    const initialBadges = window.ihatetoolInitialBadges;
    if (initialBadges) element.querySelector('.footer-featured').replaceWith(initialBadges);
    element.querySelector('.site-end-top').addEventListener('click', event => {
      event.preventDefault();
      const main = document.getElementById('main');
      const scroller = main?.querySelector(':scope > div.h-full.overflow-y-auto') || main;
      scroller?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
      (masthead.querySelector('.masthead-brand').getClientRects().length
        ? masthead.querySelector('.masthead-brand') : toolRail.firstElementChild).focus({ preventScroll: true });
    });
    return element;
  }

  function mountToolBreadcrumb(scroller, path) {
    const toolbar = scroller.querySelector('.anim-workspace > header:has(h1)');
    if (!path.startsWith('/tools/') || !toolbar) {
      toolBreadcrumb?.remove();
      toolDescription?.remove();
      return;
    }
    if (!toolBreadcrumb) {
      toolBreadcrumb = document.createElement('nav');
      toolBreadcrumb.className = 'tool-breadcrumb';
      toolBreadcrumb.setAttribute('aria-label', 'Breadcrumb');
      toolBreadcrumb.innerHTML = '<a href="/">Home</a><span aria-hidden="true">/</span><a href="/all-tools/">All tools</a><span aria-hidden="true">/</span><span aria-current="page"></span>';
    }
    const category = categories.find(([, href]) => href === '/' + toolbar.parentElement.dataset.cat + '/');
    const categoryLink = toolBreadcrumb.children[2];
    const categoryHref = category?.[1] || '/all-tools/';
    if (categoryLink.getAttribute('href') !== categoryHref) {
      categoryLink.href = categoryHref;
      categoryLink.textContent = category?.[0] || 'All tools';
    }
    const title = toolbar.querySelector('h1').textContent;
    const current = toolBreadcrumb.lastElementChild;
    if (current.textContent !== title) current.textContent = title;
    if (toolbar.previousElementSibling !== toolBreadcrumb) toolbar.before(toolBreadcrumb);
    if (!toolDescription) {
      toolDescription = document.createElement('p');
      toolDescription.className = 'tool-description';
    }
    const description = document.querySelector('meta[name="description"]')?.content;
    if (description && toolDescription.textContent !== description) toolDescription.textContent = description;
    if (description && toolbar.nextElementSibling !== toolDescription) toolbar.after(toolDescription);
  }

  async function updateToolNavigation(path) {
    const panel = document.querySelector('#studio-navigation');
    if (!panel || panel.dataset.route === path) return;
    panel.dataset.route = path;
    panel.querySelector('.studio-tool-list')?.remove();
    if (!path.startsWith('/tools/')) return;
    try {
      const catalog = await readDirectory();
      const group = catalog.querySelector(`#catalog a[href="${CSS.escape(path)}"]`)?.closest('[data-category]');
      if (!group || panel.dataset.route !== path) return;
      const section = document.createElement('section');
      section.className = 'studio-tool-list';
      section.innerHTML = '<h2></h2><input type="search" placeholder="Search these tools" aria-label="Search these tools"><a href="/all-tools/">All tools →</a><nav aria-label="Tools in this studio"></nav>';
      section.querySelector('h2').textContent = group.querySelector('h2').textContent;
      const nav = section.querySelector('nav');
      for (const original of group.querySelectorAll('li a')) {
        const link = document.createElement('a');
        link.href = original.getAttribute('href');
        link.textContent = original.textContent;
        if (original.getAttribute('href') === path) link.setAttribute('aria-current', 'page');
        nav.append(link);
      }
      section.querySelector('input').addEventListener('input', event => {
        const query = event.target.value.trim().toLocaleLowerCase();
        for (const link of nav.children) link.hidden = !link.textContent.toLocaleLowerCase().includes(query);
      });
      panel.prepend(section);
    } catch { /* The shared navigation remains available offline. */ }
  }

  let compressionMode;
  function mountCompressionOptions(workspace) {
    const upload = workspace?.querySelector('.dropzone');
    const previous = workspace?.querySelector('.compression-options');
    if (!upload) {
      previous?.remove();
      if (compressionMode !== undefined) {
        const modes = workspace?.querySelectorAll('button[aria-pressed] > span.font-medium');
        const selected = modes?.[compressionMode];
        if (selected) {
          compressionMode = undefined;
          selected.parentElement.click();
        }
      }
      return;
    }
    if (previous) return;
    const panel = document.createElement('aside');
    panel.className = 'compression-options';
    panel.innerHTML = '<h2>Output settings</h2><label>Compression mode<select><option>Optimize structure</option><option>Reduce to images</option></select></label><p>Optimize structure keeps text selectable. Reduce to images renders pages as JPEGs.</p>';
    panel.querySelector('select').addEventListener('change', event => { compressionMode = event.target.selectedIndex; });
    workspace.querySelector(':scope > footer')?.before(panel);
  }

  function mountCategoryPreviews(main) {
    for (const category of main.querySelectorAll('[aria-labelledby="cats-h"] > ul > li')) {
      if (category.querySelector('.category-preview')) continue;
      const heading = category.querySelector(':scope > a[href]');
      const slug = heading?.getAttribute('href').split('/').filter(Boolean)[0];
      if (!slug || !categories.some(([, href]) => href === '/' + slug + '/')) continue;
      const entries = [...main.querySelectorAll('[aria-labelledby="sec-' + slug + '"] a[href^="/tools/"]:has(h3)')].slice(0, 3);
      if (!entries.length) continue;
      const preview = document.createElement('div');
      preview.className = 'category-preview';
      for (const entry of entries) {
        const link = document.createElement('a');
        link.href = entry.href;
        link.textContent = entry.querySelector('h3').textContent;
        preview.append(link);
      }
      category.append(preview);
    }
  }

  async function loadStartDirectory(section) {
    try {
      const source = await readDirectory();
      const groups = [...source.querySelectorAll('#catalog section[data-category]')];
      if (!groups.length) return;
      const captions = new Map([...source.querySelectorAll('#catalog a[data-caption]')].map(link =>
        [link.getAttribute('href'), link.dataset.caption]));
      for (const link of section.closest('.start-page').querySelectorAll('.start-popular a')) {
        const description = captions.get(new URL(link.href).pathname);
        if (!description) continue;
        const caption = document.createElement('small');
        caption.className = 'tool-card-caption';
        caption.textContent = description;
        caption.setAttribute('aria-hidden', 'true');
        link.querySelector('.tool-card-copy').append(caption);
      }

      const media = groups.find(group => group.dataset.category === 'media');
      if (media) {
        for (const key of ['video', 'audio']) {
          const group = media.cloneNode(true);
          group.dataset.category = key;
          for (const entry of group.querySelectorAll('li a')) {
            if (!belongsToMedia(entry, key)) entry.closest('li').remove();
          }
          groups.push(group);
        }
      }
      for (const count of section.closest('.start-page').querySelectorAll('[data-feature-count]')) {
        const group = groups.find(item => item.dataset.category === count.dataset.featureCount);
        if (group) count.textContent = group.querySelectorAll('li a').length;
      }
      const categoryOrder = new Map(featuredCategories.map(({ key }, index) => [key, index]));
      groups.sort((a, b) => (categoryOrder.get(a.dataset.category) ?? categoryOrder.size) -
        (categoryOrder.get(b.dataset.category) ?? categoryOrder.size));
      const tabs = document.createElement('div');
      tabs.className = 'start-tabs';
      const list = document.createElement('div');
      list.className = 'start-tool-groups';
      const filters = document.createElement('div');
      filters.className = 'start-subfilters';
      filters.setAttribute('role', 'group');
      filters.setAttribute('aria-label', 'Tool groups');
      function select(group, current) {
        for (const button of tabs.children) button.setAttribute('aria-pressed', String(button === current));
        const links = [...group.querySelectorAll('li a')].map(original => {
          const link = document.createElement('a');
          link.href = original.getAttribute('href');
          const copy = document.createElement('span');
          copy.className = 'tool-card-copy';
          const title = document.createElement('span');
          title.textContent = original.textContent;
          copy.append(title);
          if (original.dataset.caption) {
            const caption = document.createElement('small');
            caption.className = 'tool-card-caption';
            caption.textContent = original.dataset.caption;
            caption.setAttribute('aria-hidden', 'true');
            copy.append(caption);
          }
          link.append(copy);
          return link;
        });
        const sections = new Map();
        const imageGroups = [
          ['Convert', /convert| to |base64/i],
          ['Compress', /compress|optim|size checker/i],
          ['Resize & crop', /resiz|crop|rotate|border|collage/i],
          ['Privacy', /metadata|exif|redact|blur|gps/i],
          ['Watermark', /watermark/i],
          ['GIF & animation', /gif|animation/i],
        ];
        for (const link of links) {
          const name = group.dataset.category === 'images'
            ? imageGroups.find(([, pattern]) => pattern.test(link.querySelector('.tool-card-copy > span').textContent))?.[0] || 'More image tools'
            : current.textContent;
          if (!sections.has(name)) sections.set(name, []);
          sections.get(name).push(link);
        }
        list.replaceChildren();
        filters.replaceChildren();
        for (const [name, tools] of sections) {
          const block = document.createElement('section');
          const title = document.createElement('h3');
          title.textContent = name;
          const grid = document.createElement('div');
          grid.className = 'start-tools';
          for (const tool of tools) {
            const slug = new URL(tool.href).pathname.split('/').filter(Boolean).pop();
            tool.dataset.cardCategory = group.dataset.category;
            tool.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="/art/card-icons.svg#${slug}"/></svg>`);
            const badge = tool.firstElementChild.cloneNode(true);
            badge.classList.add('card-action-badge');
            tool.append(badge);
          }
          grid.append(...tools);
          block.append(title, grid);
          list.append(block);
        }
        if (sections.size > 1) {
          for (const [index, label] of ['All', ...sections.keys()].entries()) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('aria-pressed', String(index === 0));
            button.addEventListener('click', () => {
              for (const option of filters.children) option.setAttribute('aria-pressed', String(option === button));
              for (const [i, block] of [...list.children].entries()) block.hidden = index !== 0 && i !== index - 1;
            });
            filters.append(button);
          }
        }
      }
      for (const group of groups) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.category = group.dataset.category;
        button.textContent = featuredCategories.find(item => item.key === group.dataset.category)?.label || categories.find(([, href]) => href === '/' + group.dataset.category + '/')?.[0] || group.dataset.category;
        const icon = featuredCategories.find(item => item.key === group.dataset.category)?.icon;
        if (icon) button.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>`);
        button.addEventListener('click', () => select(group, button));
        tabs.append(button);
      }
      section.querySelector('.catalog-intro').after(tabs, filters, list);
      const first = Math.max(0, groups.findIndex(group => group.dataset.category === 'images'));
      function selectFromHash() {
        const key = location.hash.slice(1).replace(/-tools$/, '');
        const index = ['video', 'audio'].includes(key) ? groups.findIndex(group => group.dataset.category === key) : -1;
        const chosen = index < 0 ? first : index;
        select(groups[chosen], tabs.children[chosen]);
        if (index >= 0) section.scrollIntoView({block:'start'});
      }
      selectFromHash();
      window.addEventListener('hashchange', () => {
        if (section.isConnected && /^#(?:audio|video)-tools$/.test(location.hash)) selectFromHash();
      });
    } catch {
      // The full directory link remains available if the inline catalog is offline.
    }
  }

  function mountStartPage(main, scroller) {
    const dashboard = main.querySelector('.workspace-dashboard');
    if (!dashboard || scroller.querySelector('.start-page')) return;
    const page = document.createElement('article');
    page.className = 'start-page';
    page.innerHTML = `
      <header class="studio-header"><button class="studio-install" type="button">Install app</button><span class="install-help" role="status" hidden></span><button class="studio-theme" type="button" aria-label="Toggle theme">${themeIcon}</button></header>
      <section class="start-intro"><h1><span>Create with ease.</span><span>All in your browser.</span></h1>
      <p>ihatetool brings everyday file work into one place. Edit photos, work with PDFs, and transform video or audio directly on your device. Open a tool and get to work without creating an account.</p>
      <button class="start-search" aria-label="Search tools" type="button" aria-haspopup="dialog"><span aria-hidden="true">What would you like to do?</span><kbd aria-hidden="true">Ctrl K</kbd></button></section>
      <aside class="start-sponsors" aria-label="Sponsors"><div><strong>SUPPORTED BY</strong><a href="https://x.com/BuildByAman/">Advertise ↗</a></div>
      <ul aria-label="Sponsors">${'<li><a href="https://x.com/BuildByAman/"><span aria-hidden="true">+</span>Your logo here</a></li>'.repeat(8)}</ul></aside>
      <section class="category-overview"><header><h2>Tool categories</h2></header><nav class="start-categories" aria-label="Categories"></nav></section>
      <section><h2>Most used</h2><div class="start-tools start-popular"></div></section>
      <section><h2>All tools <span class="feature-count">547 tools</span></h2><p class="catalog-intro">Find tools for photos, PDFs, video, audio and more.</p><a class="start-directory" href="/all-tools/">Browse 547 tools →</a></section>
      <section class="start-faq"><h2>Frequently asked questions</h2><div>
        <details open><summary>Where are my files processed?</summary><p>Local tools process the files you select in your browser. See the <a href="/privacy/">privacy policy</a> for details about network requests.</p></details>
        <details open><summary>How do I find a tool?</summary><p>Search by name, choose a category, or browse the <a href="/all-tools/">full directory</a>.</p></details>
        <details open><summary>Does it work offline?</summary><p>The tool page and its assets need to load first. Local processing can continue once the required assets are available.</p></details>
        <details open><summary>Do I need an account?</summary><p>You can open and use the tools without creating an ihatetool account.</p></details>
        <details open><summary>Can I use the tools on my phone?</summary><p>Yes. File size and format support depend on your device and browser.</p></details>
        <details open><summary>Where can I report a problem?</summary><p>Use the <a href="/contact/">contact page</a> and include the tool name and browser.</p></details>
      </div></section>
      <button class="start-workspace" type="button" aria-expanded="false">Open file workspace</button>`;
    const cards = page.querySelector('.start-categories');
    for (const {label, key, href, icon, tools} of featuredCategories) {
      const card = document.createElement('a');
      card.href = href;
      card.dataset.feature = key;
      card.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>
        <h2><span>${label}</span> <span class="feature-count" data-feature-count="${key}"></span></h2>
        ${tools.map(([name]) => `<small>→ <span>${name}</span></small>`).join('')}
        <strong class="feature-action">All ${label.toLowerCase()} tools →</strong>`;
      cards.append(card);
    }
    const popular = page.querySelector('.start-tools');
    for (const original of dashboard.querySelectorAll('[aria-labelledby="quick-h"] li > a')) {
      const link = document.createElement('a');
      link.href = original.href;
      const icon = original.querySelector('svg')?.cloneNode(true);
      if (icon) {
        link.append(icon);
        const art = icon.cloneNode(true);
        art.classList.add('feature-art');
        art.setAttribute('aria-hidden', 'true');
        art.setAttribute('viewBox', '-10 -9 43 40');
        art.setAttribute('stroke-width', '1');
        const sheet = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        sheet.innerHTML = '<rect x="-6" y="-5" width="31" height="29" rx="3" transform="rotate(-9 10 10)" fill="var(--surface)" stroke="currentColor"/><rect x="-2" y="-3" width="31" height="30" rx="3" fill="var(--surface)" stroke="currentColor"/>';
        art.prepend(sheet);
        link.append(art);
      }
      const name = document.createElement('span');
      name.textContent = original.textContent.trim();
      const copy = document.createElement('span');
      copy.className = 'tool-card-copy';
      copy.append(name);
      link.append(copy);
      if (new URL(link.href).pathname === '/tools/pdf-merge/') popular.prepend(link);
      else popular.append(link);
    }
    const featured = page.querySelector('.start-popular').parentElement;
    page.querySelector('.start-intro').after(featured);
    const installButton = page.querySelector('.studio-install');
    const help = page.querySelector('.install-help');
    installButton.hidden = Boolean(installed);
    installButton.addEventListener('click', async () => {
      const prompt = installPrompt;
      installPrompt = null;
      help.hidden = true;
      if (prompt) {
        try {
          await prompt.prompt();
          return;
        } catch { /* The browser may have invalidated this request. */ }
      }
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      help.textContent = apple ? 'In Safari, tap Share, then Add to Home Screen.'
        : /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent) ? 'In Safari, choose File → Add to Dock.'
        : 'Look for Install app in your browser menu. In Chrome, check Cast, save and share.';
      help.hidden = false;
    });
    page.querySelector('.studio-theme').addEventListener('click', () => masthead.querySelector('.masthead-theme').click());
    page.querySelector('.start-search').addEventListener('click', () => dashboard.querySelector('.workspace-search').click());
    page.querySelector('.start-workspace').addEventListener('click', event => {
      const open = main.classList.toggle('file-workspace-open');
      event.currentTarget.setAttribute('aria-expanded', String(open));
      if (open) dashboard.querySelector('.workspace-file-drop').scrollIntoView({block:'start'});
    });
    dashboard.before(page);
    loadStartDirectory(page.querySelector('.start-directory').parentElement);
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
    const [, path] = split(location.pathname);
    const toolCategory = main.querySelector('.anim-workspace')?.dataset.cat;
    const section = path.startsWith('/tools/') ? (toolCategory ? '/' + toolCategory + '/' : '/all-tools/') : path;
    toolRail ||= createToolRail();
    if (!toolRail.isConnected) masthead.after(toolRail);
    for (const link of document.querySelectorAll('.tool-rail > a, #studio-navigation .studio-links a')) {
      const target = new URL(link.href);
      const selected = !link.classList.contains('rail-brand') && (target.hash ? target.hash === location.hash : split(target.pathname)[1] === section && (!location.hash || section !== '/'));
      if (selected && !link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'page');
      else if (!selected && link.hasAttribute('aria-current')) link.removeAttribute('aria-current');
    }
    document.body.classList.toggle('layout-category', categories.some(([, href]) => href === path));
    document.body.classList.toggle('layout-settings', path === '/settings/');
    document.body.classList.toggle('layout-privacy', path === '/privacy/');
    document.body.classList.toggle('layout-home', path === '/');
    document.body.classList.toggle('layout-tool', path.startsWith('/tools/'));
    document.body.classList.toggle('layout-wide-tool', /^\/tools\/[^/]*(editor|studio|designer|maker|builder)[^/]*\//.test(path));
    const scroller = main.querySelector(':scope > div.h-full.overflow-y-auto') || main;
    if (path === '/') {
      mountCategoryPreviews(main);
      mountStartPage(main, scroller);
    }
    mountToolBreadcrumb(scroller, path);
    updateToolNavigation(path);
    if (path === '/tools/pdf-compress/') mountCompressionOptions(main.querySelector('.anim-workspace'));
    else compressionMode = undefined;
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
    const title = translation(originalTitle);
    if (document.title !== title) document.title = title;
    for (const [element, value] of descriptions) element.content = translation(value);
    paintedLocale = active !== 'en';
  }

  function schedule() {
    if (timer) return;
    timer = requestAnimationFrame(() => {
      timer = 0;
      paint();
    });
  }

  async function choose(code) {
    const current = ++generation;
    let loaded;
    try {
      loaded = await loadDictionary(code);
    } catch {
      if (current === generation) toggle.title = 'Translation could not load. Select the language again to retry.';
      return;
    }
    if (current !== generation) return;
    active = code;
    dictionary = loaded;
    applyDocumentLanguage();
    toggle.textContent = code.toUpperCase();
    toggle.setAttribute('aria-label', labels[code]);
    toggle.title = labels[code];
    for (const [choice, link] of choices) {
      if (choice === code) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (timer) cancelAnimationFrame(timer);
    timer = 0;
    paint();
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
      if (browse?.open && !browse.contains(event.target) && !menu.contains(event.target)) browse.open = false;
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
