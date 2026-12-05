(() => {
  const saved = localStorage.getItem('everything-theme') || 'system';
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    document.documentElement.dataset.theme = saved === 'system' ? (scheme.matches ? 'dark' : 'light') : saved;
  };
  apply();
  scheme.addEventListener('change', apply);
})();
