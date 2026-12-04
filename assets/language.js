const button = document.querySelector('#language');
const copy = [...document.querySelectorAll('[data-copy]')];
const labels = [...document.querySelectorAll('[data-label]')];
const EnglishCopy = copy.map((element) => element.innerHTML);
const EnglishLabels = labels.map((element) => element.getAttribute('aria-label'));
const EnglishTitle = document.title;
const RussianCopy = {
  skip: 'Перейти к содержанию',
  name: 'Алхан Актемиров',
  navGames: 'Игры',
  navAbout: 'Обо мне',
  heroTitle: 'Я делаю игры<span>.</span>',
  heroLead: 'Я Алхан, продюсер видеоигр и инди-разработчик. Здесь можно сыграть в мои браузерные игры и посмотреть другие проекты, над которыми я работал.',
  explore: 'Посмотреть игры',
  gamesTitle: 'Избранные игры<span>.</span>',
  saltMeta: 'Браузер · Аркадная гонка',
  saltDesc: 'Управляй гоночным болидом над солончаком. Лови ускорения, объезжай препятствия и побей свой рекорд на процедурной трассе.',
  xoMeta: 'Браузер · Крестики-нолики',
  xoDesc: 'Яркие крестики-нолики с анимациями. Играй против компьютера на трёх уровнях сложности или вдвоём на одном экране.',
  geoMeta: 'Скачать · Экшен-стратегия',
  geoDesc: 'Управляй боевым мехом, захватывай территории и собирай армию. Игра создана вместе с Зелимханом Янгулбаевым.',
  play: 'Играть в браузере',
  itchGame: 'Открыть на itch.io',
  aboutTitle: 'Обо мне<span>.</span>',
  aboutText: 'Я работаю продюсером видеоигр и в свободное время делаю небольшие игры. Люблю аркадные механики и довожу до ума то, как игра откликается на каждое действие.',
  backToTop: 'Наверх',
};
const RussianLabels = {
  navigation: 'Основная навигация',
  playSalt: 'Играть в Salt Vector',
  playXo: 'Играть в XO POP!',
  viewGeo: 'Открыть GeoColiseum на itch.io',
};

function render(language) {
  const isRussian = language === 'ru';
  document.documentElement.lang = language;
  document.title = isRussian ? 'Алхан Актемиров · Портфолио игр' : EnglishTitle;
  copy.forEach((element, index) => {
    element.innerHTML = isRussian ? RussianCopy[element.dataset.copy] : EnglishCopy[index];
  });
  labels.forEach((element, index) => {
    element.setAttribute('aria-label', isRussian ? RussianLabels[element.dataset.label] : EnglishLabels[index]);
  });
  button.textContent = isRussian ? 'EN' : 'RU';
  button.lang = isRussian ? 'en' : 'ru';
  button.setAttribute('aria-label', isRussian ? 'Switch to English' : 'Переключить на русский');
}

try {
  if (localStorage.getItem('portfolio-language') === 'ru') render('ru');
} catch {
  // Language switching also works in contexts that block storage.
}

button.hidden = false;
button.addEventListener('click', () => {
  const language = document.documentElement.lang === 'en' ? 'ru' : 'en';
  render(language);
  try {
    localStorage.setItem('portfolio-language', language);
  } catch {
    // Keep the choice for the current page.
  }
});
