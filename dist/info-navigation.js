(() => {
  const rail = document.querySelector('.info-page > aside');
  const browse = document.querySelector('.info-browse');
  const collapse = rail.querySelector('div:first-child > span > button');
  const search = rail.querySelector(':scope > div:nth-child(2) > button');
  const media = matchMedia('(max-width: 767px)');
  function closeDrawer() {
    rail.removeAttribute('data-drawer');
    browse.setAttribute('aria-expanded', 'false');
  }
  browse.addEventListener('click', () => {
    rail.removeAttribute('data-collapsed');
    const open = rail.toggleAttribute('data-drawer');
    browse.setAttribute('aria-expanded', String(open));
    if (open) search.focus();
  });
  collapse.addEventListener('click', () => {
    if (media.matches) {
      closeDrawer();
      browse.focus();
    } else {
      const collapsed = rail.toggleAttribute('data-collapsed');
      collapse.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    }
  });
  media.addEventListener('change', closeDrawer);
  function openSearch() {
    const locale = location.pathname.match(/^\/(en|zh|ja)\//)?.[1];
    const directory = (locale ? '/' + locale : '') + '/all-tools/';
    if (location.pathname === directory) document.querySelector('#query').focus();
    else location.assign(directory + '#query');
  }
  search.addEventListener('click', openSearch);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && rail.hasAttribute('data-drawer')) {
      closeDrawer();
      browse.focus();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
  });
  let directory;
  for (const button of rail.querySelectorAll('li[data-cat] button')) {
    button.addEventListener('click', async () => {
      const row = button.closest('li');
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      let links = row.querySelector('.info-category-links');
      if (links) { links.hidden = !open; return; }
      if (!open) return;
      try {
        directory ||= fetch('/all-tools/').then(response => {
          if (!response.ok) throw new Error('Directory unavailable');
          return response.text();
        }).then(html => new DOMParser().parseFromString(html, 'text/html'));
        const page = await directory;
        if (row.querySelector('.info-category-links')) return;
        const section = page.querySelector('#catalog [data-category="' + row.dataset.cat + '"] ul');
        if (!section) throw new Error('Category unavailable');
        links = section.cloneNode(true);
        links.className = 'info-category-links';
        links.hidden = button.getAttribute('aria-expanded') !== 'true';
        row.append(links);
      } catch {
        directory = null;
        button.setAttribute('aria-expanded', 'false');
      }
    });
  }
})();
