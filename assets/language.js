(() => {
  const language = document.getElementById('language');
  const menu = document.getElementById('menu-toggle');
  const nav = document.getElementById('navigation');
  const mobile = window.matchMedia('(max-width: 760px)');
  const copy = [...document.querySelectorAll('[data-ru]')].map(node => [node, node.textContent]);
  const labels = [...document.querySelectorAll('[data-ru-label]')].map(node => [node, node.getAttribute('aria-label')]);
  const buttons = language.querySelectorAll('button');

  function render(lang) {
    document.documentElement.lang = lang;
    for (const [node, en] of copy) node.textContent = lang === 'ru' ? node.dataset.ru : en;
    for (const [node, en] of labels) node.setAttribute('aria-label', lang === 'ru' ? node.dataset.ruLabel : en);
    buttons.forEach(button => button.setAttribute('aria-pressed', String(lang === button.lang)));
    document.querySelectorAll('a[data-localize]').forEach(link => {
      link.search = '?lang=' + lang;
    });
  }

  let lang = 'en';
  try {
    if (localStorage.getItem('portfolio-language') === 'ru') lang = 'ru';
  } catch { /* The site also works with storage disabled. */ }
  render(lang);
  language.hidden = false;
  buttons.forEach(button => button.addEventListener('click', () => {
    render(button.lang);
    try { localStorage.setItem('portfolio-language', button.lang); } catch { /* Session only. */ }
  }));

  function setMenu(open) {
    menu.hidden = !mobile.matches;
    menu.setAttribute('aria-expanded', String(open));
    nav.hidden = mobile.matches && !open;
  }
  setMenu(false);
  mobile.addEventListener('change', () => setMenu(false));
  menu.addEventListener('click', () => setMenu(nav.hidden));
  document.addEventListener('click', event => {
    if (!nav.hidden && mobile.matches && !menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobile.matches && !nav.hidden) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!nav.hidden && mobile.matches && !menu.contains(event.target) && !nav.contains(event.target)) setMenu(false);
  });
})();
