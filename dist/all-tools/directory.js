const query = document.querySelector('#query');
const category = document.querySelector('#category');
const results = document.querySelector('#results');
const groups = [...document.querySelectorAll('[data-category]')].map(group => ({
  group,
  rows: [...group.querySelectorAll('li')].map(row => ({ row, name: row.textContent.toLowerCase() })),
}));

for (const { group } of groups) {
  for (const link of group.querySelectorAll('a[data-caption]')) {
    const slug = new URL(link.href).pathname.split('/').filter(Boolean).pop();
    link.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="/art/card-icons.svg#${slug}"/></svg>`);
    const badge = link.firstElementChild.cloneNode(true);
    badge.classList.add('card-action-badge');
    link.append(badge);
    const caption = document.createElement('small');
    caption.className = 'tool-card-caption';
    caption.textContent = link.dataset.caption;
    caption.setAttribute('aria-hidden', 'true');
    if (caption.textContent) link.append(caption);
  }
}
category.value = 'images';

const categoryButtons = document.createElement('div');
categoryButtons.className = 'directory-categories';
categoryButtons.setAttribute('role', 'group');
categoryButtons.setAttribute('aria-label', 'Category');
for (const option of category.options) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = option.value;
  button.textContent = option.textContent;
  button.addEventListener('click', () => {
    category.value = button.value;
    filter();
  });
  categoryButtons.append(button);
}
document.querySelector('.filters').after(categoryButtons);
category.closest('label').hidden = true;

function filter() {
  for (const button of categoryButtons.children) {
    button.setAttribute('aria-pressed', String(button.value === category.value));
  }
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const { group, rows } of groups) {
    let matches = 0;
    const categoryMatches = !category.value || category.value === group.dataset.category;
    for (const { row, name } of rows) {
      row.hidden = !categoryMatches || !terms.every(term => name.includes(term) || row.textContent.toLowerCase().includes(term));
      if (!row.hidden) matches++;
    }
    group.hidden = matches === 0;
    shown += matches;
  }
  const language = document.documentElement.lang;
  if (language === 'zh-Hans') results.textContent = shown === 0 ? '没有找到匹配的工具' : `${shown} 个工具`;
  else if (language === 'ja') results.textContent = shown === 0 ? '一致するツールがありません' : `${shown} 件のツール`;
  else if (language === 'fr') results.textContent = shown === 0 ? 'Aucun outil trouvé' : `${shown} ${shown === 1 ? 'outil' : 'outils'}`;
  else if (language === 'ar') results.textContent = shown === 0 ? 'لم يتم العثور على أدوات مطابقة' : `عدد الأدوات: ${new Intl.NumberFormat('ar').format(shown)}`;
  else results.textContent = shown === 0 ? 'No tools match your search' : `${shown} ${shown === 1 ? 'tool' : 'tools'}`;
}

document.querySelector('.filters').hidden = false;
query.addEventListener('input', filter);
category.addEventListener('change', filter);
filter();

new MutationObserver(filter).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

if (location.hash === "#query") query.focus();
