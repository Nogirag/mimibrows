window.MIMI = (function () {
  // Root pages (index.html) and subfolder pages (pages/*.html) share one config,
  // so data paths need a prefix pointing back to the site root. Reading it from this
  // script's own URL keeps that true when the site lives in a subfolder, as it does
  // on GitHub Pages (https://<user>.github.io/mimi/).
  var self = (document.currentScript && document.currentScript.src) || '';
  var base = self ? self.replace(/js\/config\.js(\?.*)?$/, '') : (location.pathname.indexOf('/', 1) > -1 ? '../' : '');

  return {
    base: base,
    brand: 'MiMi brows',
    tagline: 'Студия архитектуры бровей',
    city: 'Москва',
    address: 'Москва, ул. Сретенский бульвар, 2с1',
    metro: 'м. Сретенский бульвар - 5 минут пешком',
    phoneDisplay: '+7 (903) 679-14-06',
    phoneHref: 'tel:+79036791406',
    whatsappHref: 'https://wa.me/79036791406',
    telegramHref: 'https://t.me/mimibrows',
    email: 'hello@mimibrows.ru',
    instagram: 'mimibrows',
    instagramHref: 'https://www.instagram.com/mimibrows/',
    mapsHref: 'https://yandex.ru/maps/',
    hours: [
      ['Пн - Сб', '10:00 - 21:00'],
      ['Вс', 'по записи']
    ],
    bookingHref: base + 'pages/zapis.html',

    metrikaId: 55917889,

    sheets: {
      // Public CSV export of the studio price sheet (gviz reader, with /export fallback).
      csvUrl: 'https://docs.google.com/spreadsheets/d/1IeCulmyXqypPegA_JGJWTjh4QUdw-iMUjDdI_6wAMSk/gviz/tq?tqx=out:csv',
      // Published HTML (webserver) URL — alternative reader, parses <td> cells.
      htmlUrl: '',
      configUrl: base + 'config/prices.json',
      fallbackUrl: base + 'data/prices-fallback.json',
            // Цены берутся из Google Таблицы. Кэш хранится сутки; ?prices=refresh принудительно обновляет.
      refreshHours: 24
    },

    // Studio photos, no Instagram needed: files in assets/img/gallery/ + this list.
    gallery: {
      url: base + 'data/gallery.json',
      dir: base + 'assets/img/gallery/'
    },

    feed: {
      url: base + 'data/feed/feed.json',
      // Same-origin endpoint only. Never point this at instagram.com: it is
      // unreachable for visitors from Russia, which is the whole reason for the cache.
      liveEndpoint: ''
    },

    // SEO keyword blocks in the footer (one per page). Edit text here, not in HTML.
    seo: {
      index: 'брови москва · архитектура бровей без резких границ · коррекция бровей после татуажа · окрашивание бровей без рыжины · ламинирование ресниц москва · ламинирование ресниц на тонкие ресницы · уход за бровями и ресницами',
      uslugi: 'сколько стоит коррекция бровей · цена окрашивания бровей краской · долговременная укладка бровей цена · перманентный макияж бровей цена · коррекция и рефреш перманентного макияжа · удаление татуажа лазером · ламинирование ресниц цена в Москве',
      raboty: 'архитектура бровей фото · брови без эффекта нарисованности · коррекция бровей после неудачного татуажа · ламинирование ресниц на тонкие ресницы · брови для круглого лица',
      'o-studii': 'как подобрать форму бровей по типу лица · коррекция бровей после химического татуажа · окрашивание бровей без рыжины · сколько держится ламинирование ресниц · ламинирование ресниц без эффекта кукольных глаз · можно ли делать ламинирование ресниц при беременности · чем долговременная укладка бровей отличается от ламинирования',
      kontakty: 'студия бровей в Москве адрес · бровист в Москве запись · ламинирование ресниц в Москве · студия бровей и ресниц у метро Сретенский бульвар'
    },

    // Page H1 headings (one per page). Edit text here, not in HTML.
    h1: {
      index: 'Студия бровей и ламинирования ресниц MiMi brows в Москве',
      uslugi: 'Услуги и цены студии MiMi brows в Москве',
      raboty: 'Работы: брови и ламинирование ресниц',
      'o-studii': 'Студия бровей и ламинирования ресниц в Москве',
      kontakty: 'Студия бровей MiMi brows в Москве: адрес и контакты',
      zapis: 'Онлайн-запись в MiMi brows',
      privacy: 'Политика конфиденциальности',
      usloviya: 'Условия и положения',
      oferta: 'Не является публичной офертой'
    }
  };
})();
