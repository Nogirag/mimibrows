/* Renders the studio photo grid: a manually curated folder first, then the cached
   Instagram feed. The browser never requests instagram.com or its CDN — both
   sources are plain files served from this site. */
window.MimiFeed = (function () {
  var cfg = window.MIMI || {};
  var F = cfg.feed || {};
  var G = cfg.gallery || {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function url(file, stamp) {
    return String(file).replace(/^\.?\//, '') + (stamp ? '?_=' + stamp : '');
  }

  function get(file, stamp) {
    return fetch(url(file, stamp), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }

  function date(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  }

  /* Photos listed in data/gallery.json live relative to the site root. */
  function galleryItems(list) {
    var base = G.dir || 'assets/img/gallery/';
    return (list || []).map(function (item, i) {
      var file = typeof item === 'string' ? item : (item.file || item.src || '');
      if (!file) return null;
      return {
        id: 'g' + i,
        media_type: 'IMAGE',
        media_local: base + file.replace(/^\.?\//, ''),
        caption: (item && (item.caption || item.title)) || ''
      };
    }).filter(Boolean);
  }

  function feedDir() {
    // Feed media is stored next to feed.json, one level below the page.
    return (F.url || 'data/feed/feed.json').replace(/[^/]*$/, '');
  }

  function card(item, onError) {
    var media = item.media_local
      ? (/^media\//.test(item.media_local) ? feedDir() : '') + item.media_local
      : (item.media_remote || '');
    var isVideo = /^VIDEO/i.test(item.media_type || '');
    var node = document.createElement('figure');
    node.className = 'feed-item';
    node.dataset.full = media;
    node.dataset.type = isVideo ? 'video' : 'image';
    node.dataset.caption = item.caption || '';
    if (isVideo) node.insertAdjacentHTML('beforeend', '<span class="badge">видео</span>');
    node.insertAdjacentHTML('beforeend', '<figcaption class="cap">' + esc((item.caption || '').slice(0, 140)) + '</figcaption>');
    var img = document.createElement('img');
    img.alt = (item.caption || 'Работа студии').slice(0, 90);
    img.loading = 'lazy';
    img.addEventListener('error', function () { node.remove(); onError && onError(); });
    node.appendChild(img);
    img.src = media; // last, so the error handler above can never miss the failure
    return node;
  }

  function empty(mount) {
    mount.innerHTML = '<div class="notice">Здесь появятся работы студии: положите фото в <code>' +
      esc(G.dir || 'assets/img/gallery/') + '</code> и добавьте их в <code>' +
      esc(G.url || 'data/gallery.json') + '</code>.</div>';
  }

  function lightbox() {
    var box = document.getElementById('lightbox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'lightbox';
      box.className = 'lightbox';
      box.innerHTML = '<button class="close" aria-label="Закрыть">&times;</button><figure></figure>';
      document.body.appendChild(box);
    }
    var figure = box.querySelector('figure');
    box.addEventListener('click', function () { box.classList.remove('open'); figure.innerHTML = ''; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { box.classList.remove('open'); figure.innerHTML = ''; } });
    return function (item) {
      figure.innerHTML = item.type === 'video'
        ? '<video src="' + esc(item.full) + '" controls playsinline></video>'
        : '<img src="' + esc(item.full) + '" alt="">';
      var cap = [item.caption, date(item.at)].filter(Boolean).join(' — ');
      figure.innerHTML += cap ? '<figcaption>' + esc(cap) + '</figcaption>' : '';
      box.classList.add('open');
    };
  }

  function bind(mount) {
    var show = lightbox();
    Array.prototype.forEach.call(mount.children, function (node) {
      node.addEventListener('click', function () {
        show({ full: node.dataset.full, type: node.dataset.type, caption: node.dataset.caption });
      });
    });
  }

  function init(mountSelector, metaSelector) {
    var mount = document.querySelector(mountSelector || '#feedGrid');
    if (!mount) return;
    var meta = document.querySelector(metaSelector || '#feedMeta');
    var stamp = Math.floor(Date.now() / 3e5);
    mount.innerHTML = '<div class="feed-grid">' + Array.apply(null, Array(8)).map(function () {
      return '<div class="feed-item" style="opacity:.45"></div>';
    }).join('') + '</div>';

    Promise.all([
      get(G.url || 'data/gallery.json', stamp).catch(function () { return null; }),
      get(F.url, stamp).catch(function () { return null; })
    ]).then(function (res) {
      var shots = galleryItems(res[0] && res[0].items);
      var posts = (res[1] && res[1].items) || [];
      var items = shots.concat(posts);
      if (!items.length) { empty(mount); if (meta) meta.textContent = ''; return; }

      var grid = document.createElement('div');
      grid.className = 'feed-grid';
      items.forEach(function (item) {
        grid.appendChild(card(item, function () {
          if (!grid.children.length && meta) meta.textContent = 'Файлы с фото недоступны — проверьте папку с работами.';
        }));
      });
      mount.innerHTML = '';
      mount.appendChild(grid);
      bind(grid);

      if (meta) {
        meta.textContent = shots.length
          ? shots.length + ' работ' + plural(shots.length) + ' в галерее' + (posts.length ? ' · +' + posts.length + ' из ленты' : '')
          : 'Лента обновлена ' + (res[1].synced_at ? date(res[1].synced_at) : 'недавно') + ' · ' + posts.length + ' публикаций';
      }
      var account = (res[1] && res[1].account) || (res[0] && res[0].account) || cfg.instagram;
      var ig = document.getElementById('igLink');
      if (ig && account) ig.href = 'https://www.instagram.com/' + account + '/';
      return null;
    }).catch(function () { empty(mount); });
  }

  function plural(n) {
    var mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'а';
    return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'ы' : '';
  }

  return { init: init };
})();
