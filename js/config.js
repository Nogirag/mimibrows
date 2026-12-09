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
    address: 'Москва, ул. Примерная, 12, студия 305',
    metro: 'м. Примерная — 5 минут пешком',
    phoneDisplay: '+7 (900) 000-00-00',
    phoneHref: 'tel:+79000000000',
    whatsappHref: 'https://wa.me/79000000000',
    telegramHref: 'https://t.me/mimibrows',
    email: 'hello@mimibrows.ru',
    instagram: 'mimibrows',
    mapsHref: 'https://yandex.ru/maps/',
    hours: [
      ['Пн — Пт', '10:00 — 20:00'],
      ['Сб', '11:00 — 18:00'],
      ['Вс', 'по записи']
    ],
    bookingHref: base + 'pages/zapis.html',

    sheets: {
      // Public CSV export of the studio price sheet (gviz reader, with /export fallback).
      csvUrl: 'https://docs.google.com/spreadsheets/d/1IeCulmyXqypPegA_JGJWTjh4QUdw-iMUjDdI_6wAMSk/gviz/tq?tqx=out:csv',
      // Published HTML (webserver) URL — alternative reader, parses <td> cells.
      htmlUrl: '',
      configUrl: base + 'config/prices.json',
      fallbackUrl: base + 'data/prices-fallback.json',
      // Как часто перечитывать таблицу: сохранённые цены показываются всегда,
      // Google запрашивается не чаще раза в сутки (или по ?prices=refresh).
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
    }
  };
})();
