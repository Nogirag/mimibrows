/* Reads service prices from a published Google Sheet.
   No API key and no backend: the browser fetches the sheet's public CSV export. */
window.MimiPrices = (function () {
  var cfg = window.MIMI || {};
  var S = cfg.sheets || {};
  var CACHE_KEY = 'mimi:prices:v1';
  var RUB = '\u20BD';

  var DEFAULT_ALIASES = {
    category: ['category', 'категория', 'категории', 'группа', 'раздел', 'блок', 'направление'],
    name: ['name', 'услуга', 'услуги', 'название', 'наименование', 'наименования', 'service', 'services', 'работа'],
    price: ['price', 'цена', 'ценa', 'стоимость', 'прайс', 'price rub', 'руб', 'цена руб'],
    price2: ['price2', 'цена 2', 'вторая цена', 'коррекц', 'с коррекцией', 'double', 'сложная', 'with', 'цена w'],
    duration: ['duration', 'время', 'длительность', 'минуты', 'time', 'minutes']
  };

  var state = { alias: DEFAULT_ALIASES, refreshMs: (S.refreshHours || 24) * 3600000 };

  /* ---------- helpers ---------- */

  function clean(text) {
    return String(text == null ? '' : text)
      .replace(/<[^>]*>/g, ' ')
      // Google Docs marks bold/headings with *, _ and # inside the cell text.
      // Only doubled underscores count: a single one is legal in sheet URLs and names.
      .replace(/\*{1,3}|_{2,3}|~{1,3}|`{1,3}|#+\s*/g, '')
      .replace(/[\u00A0\u2007\u202F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toNumber(value) {
    if (value == null) return null;
    var s = String(value).replace(/[^\d.,-]/g, ' ').trim();
    if (!/[\d]/.test(s)) return null;
    // "1 200,50" and "1,200.50" both handled: the last separator wins as decimal.
    var lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else if (lastDot > lastComma) s = s.replace(/,/g, '');
    else s = s.replace(/[.,]/g, '');
    var n = parseFloat(s.replace(/\s+/g, ''));
    return isFinite(n) ? n : null;
  }

  function money(value) {
    if (value === null || value === undefined || value === '') return '';
    var n = toNumber(value);
    if (n === null) return clean(value);
    return n.toLocaleString('ru-RU', { maximumFractionDigits: n % 1 ? 2 : 0 }) + ' ' + RUB;
  }

  /* A bare number in the duration column means minutes. */
  function minutes(value) {
    var text = clean(value);
    if (!text || /\D/.test(text)) return text;
    var n = toNumber(text);
    if (n === null) return text;
    if (n < 15) return n + ' ч';
    var h = Math.floor(n / 60), m = n % 60;
    return h ? (m ? h + ' ч ' + m + ' мин' : h + ' ч') : n + ' мин';
  }

  function csv(text) {
    var rows = [], row = [], field = '', q = false, i = 0, c;
    text = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    while (i < text.length) {
      c = text[i++];
      if (q) {
        if (c === '"') {
          if (text[i] === '"') { field += '"'; i++; }
          else q = false;
        } else field += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function htmlRows(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    return Array.prototype.map.call(doc.querySelectorAll('tr'), function (tr) {
      return Array.prototype.map.call(tr.querySelectorAll('td,th'), clean);
    });
  }

  function looksLikeSheet(payload) {
    return Array.isArray(payload) && payload.length > 1 && Array.isArray(payload[0]);
  }

  function sheetUrl(url) {
    // Accept an ordinary /edit link and turn it into a public CSV export link,
    // keeping ?gid= so multi-tab sheets point at the right tab.
    var id = String(url).match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!id) return url;
    var gid = String(url).match(/[?&]gid=(\d+)/);
    return 'https://docs.google.com/spreadsheets/d/' + id[1] + '/gviz/tq?tqx=out:csv' + (gid ? '&gid=' + gid[1] : '');
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !looksLikeSheet(obj.rows)) return null;
      return obj;
    } catch (e) { return null; }
  }

  function writeCache(rows, source) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), source: source, rows: rows })); }
    catch (e) { /* private mode */ }
  }

  /* ---------- column mapping ---------- */

  /* Russian headers arrive in many shapes: "Наименования", "услуга (полная)", "минуты". */
  function stem(word) { return word.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/[ьыё]$/, '').replace(/й$/, '').replace(/\s+/g, ' ').trim(); }

  function label(text) { return stem(clean(text).toLowerCase().replace(/[*_~`#>+]+/g, ' ')); }

  function matches(cell, aliases) {
    // Exact first, then prefix, then substring — a loose "contains" alone lets
    // "оформление и услуги" steal the name column from the real header.
    var c = stem(cell);
    return aliases.some(function (a) { return cell === a || c === a || c === stem(a); })
      || aliases.some(function (a) { return a.length > 2 && (cell.indexOf(a) === 0 || c.indexOf(stem(a)) === 0); })
      || aliases.some(function (a) { return a.length > 3 && cell.indexOf(' ' + a) > -1; });
  }

  /* Spare columns the owner keeps in the sheet ("запасной столбец", "пусто") are not notes. */
  function isScratch(cell) {
    return /запасн|служеб|чернов|не использ|(^|\s)пуст|(^|\s)(temp|tmp|test|тест)(\s|$)/i.test(cell);
  }

  function mapColumns(header, rows) {
    var norm = header.map(label);
    var map = {}, taken = {}, labelled = {};
    norm.forEach(function (cell, i) { if (cell) labelled[i] = true; });
    ['category', 'name', 'duration', 'price'].forEach(function (key) {
      var idx = -1;
      norm.some(function (cell, i) {
        if (!taken[i] && matches(cell, state.alias[key])) { idx = i; return true; }
        return false;
      });
      if (idx > -1) { map[key] = idx; taken[idx] = true; }
    });
    // A second price column, e.g. "с коррекцией".
    if (map.price !== undefined) {
      norm.forEach(function (cell, i) {
        if (i === map.price || taken[i]) return;
        if (matches(cell, state.alias.price2)) { map.price2 = i; taken[i] = true; }
      });
    }
    map.scratch = {};
    norm.forEach(function (cell, i) {
      var used = i === map.category || i === map.name || i === map.price || i === map.price2 || i === map.duration;
      if (cell && !used && isScratch(cell)) { map.scratch[i] = true; delete labelled[i]; }
    });
    map.labelled = labelled;
    return map;
  }

  /* Row-number columns ("№", "1, 2, 3…") carry no price meaning. */
  function indexColumns(rows, start, labelled) {
    var named = {};
    if (labelled) Object.keys(labelled).forEach(function (i) { named[i] = true; });
    else rows.slice(start).forEach(function (cells) {
      cells.forEach(function (value, i) { if (clean(value)) named[i] = true; });
    });
    var seq = {}, total = 0;
    rows.slice(start).forEach(function (cells) {
      var filled = cells.filter(clean).length;
      if (!filled) return;
      total++;
      cells.forEach(function (value, i) { if (/^\d{1,3}$/.test(clean(value))) seq[i] = (seq[i] || 0) + 1; });
    });
    return Object.keys(seq).filter(function (i) {
      return total >= 2 && seq[i] >= Math.max(2, total * 0.6) && named[i] <= 1;
    }).map(Number);
  }

  function numericColumns(rows, index) {
    // Columns that carry numbers in at least two data rows.
    var counts = {};
    rows.slice(index).forEach(function (cells) {
      cells.forEach(function (value, i) { var n = toNumber(value); if (n !== null && n >= 50) counts[i] = (counts[i] || 0) + 1; });
    });
    return Object.keys(counts).filter(function (i) { return counts[i] >= 2; }).map(Number);
  }

  /* A leftover numeric column next to the price is the secondary price. */
  function detectPrice2(rows, map, start) {
    if (map.price === undefined) return map;
    var skipped = indexColumns(rows, start, map.labelled);
    var extras = numericColumns(rows, start).filter(function (i) {
      return i !== map.price && skipped.indexOf(i) < 0 &&
        i !== map.name && i !== map.category && i !== map.duration && i !== map.price2;
    });
    if (map.price2 === undefined && extras.length === 1) map.price2 = extras[0];
    return map;
  }

  /* A first row counts as a header only if its cells map to known columns. */
  function headerMap(rows) {
    if (!rows.length) return { map: {}, start: 0 };
    var map = mapColumns(rows[0], rows);
    if (map.name === undefined && map.price === undefined) return { map: {}, start: 0 };
    return { map: detectPrice2(rows, map, 1), start: 1 };
  }

  /* ---------- rows -> model ---------- */

  function build(rows) {
    var head = headerMap(rows), map = head.map, start = head.start;
    var skip = indexColumns(rows, start, map.labelled);
    var groups = [], byName = {};

    rows.slice(start).forEach(function (cells) {
      var vals = cells.map(clean);
      if (!vals.some(Boolean)) return;

      if (map.name === undefined) {
        // No header at all: a row with text but no numbers is treated as a section title.
        var filled = vals.filter(Boolean);
        if (filled.length === 1 && !toNumber(filled[0])) {
          groups.push({ title: filled[0], items: [] });
          return;
        }
        var priceIdx = -1;
        vals.forEach(function (v, i) { if (priceIdx < 0 && i > 0 && toNumber(v) !== null && toNumber(v) >= 100) priceIdx = i; });
        if (priceIdx < 0 || !vals[0]) return;
        groups.length || groups.push({ title: '', items: [] });
        groups[groups.length - 1].items.push({ name: vals[0], price: money(vals[priceIdx]), price2: '', note: '' });
        return;
      }

      var name = vals[map.name];
      if (!name) return;
      var cat = map.category !== undefined ? vals[map.category] : '';
      var price = map.price !== undefined ? money(vals[map.price]) : '';
      var price2 = map.price2 !== undefined ? money(vals[map.price2]) : '';
      var dur = map.duration !== undefined ? minutes(vals[map.duration]) : '';
      var note = vals.filter(function (v, i) {
        if (!v || skip.indexOf(i) > -1 || map.labelled[i] === undefined) return false;
        return i !== map.name && i !== map.category && i !== map.price && i !== map.price2 && i !== map.duration;
      }).join(' · ');

      if (cat && !byName[cat]) { byName[cat] = { title: cat, items: [] }; groups.push(byName[cat]); }
      if (!groups.length) groups.push({ title: '', items: [] });
      (cat ? byName[cat] : groups[groups.length - 1]).items.push({ name: name, price: price, price2: price2, duration: dur, note: note });
    });

    return groups.filter(function (g) { return g.items.length; });
  }

  function normalizeFallback(list) {
    return list.map(function (g) {
      return { title: clean(g.title || g.category || ''), items: (g.items || []).map(function (i) {
        return { name: clean(i.name || i.service), price: money(i.price), price2: money(i.price2 || ''), duration: clean(i.duration || i.time || ''), note: clean(i.note || '') };
      }) };
    });
  }

  /* ---------- render ---------- */

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function render(groups, mount) {
    var hasSecond = groups.some(function (g) { return g.items.some(function (i) { return i.price2; }); });
    mount.innerHTML = groups.map(function (g) {
      return '<div class="price-group">' +
        (g.title ? '<h3>' + esc(g.title) + '</h3>' : '') +
        '<table class="price-table"><thead><tr>' +
        '<th>Услуга</th>' +
        (hasSecond ? '<th>Цена</th><th>С коррекцией</th>' : '<th>Цена</th>') +
        (g.items.some(function (i) { return i.duration; }) ? '<th>Время</th>' : '') +
        '</tr></thead><tbody>' +
        g.items.map(function (i) {
          return '<tr>' +
            '<td class="name">' + esc(i.name) + (i.note ? '<div class="note">' + esc(i.note) + '</div>' : '') + '</td>' +
            '<td class="money">' + esc(i.price) + '</td>' +
            (hasSecond ? '<td class="money">' + esc(i.price2 || '') + '</td>' : '') +
            '<td class="dur">' + esc(i.duration || '') + '</td>' +
            '</tr>';
        }).join('') +
        '</tbody></table></div>';
    }).join('');
  }

  function meta(text, warn) {
    var el = document.getElementById('priceMeta');
    if (el) el.innerHTML = '<span><i class="dot' + (warn ? ' warn' : '') + '"></i>' + esc(text) + '</span>';
  }

  function skeleton(mount) {
    mount.innerHTML = '<div class="price-group"><table class="price-table"><tbody>' +
      Array.apply(null, Array(6)).map(function () {
        return '<tr class="skeleton-row"><td><span></span></td><td><span></span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- sources ---------- */

  function resolveUrl() {
    var explicit = clean(S.csvUrl || '');
    if (explicit && !/PASTE|YOUR_/i.test(explicit)) return Promise.resolve(sheetUrl(explicit));
    return fetch(S.configUrl, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && j.columns) {
          // Config adds synonyms to the built-in ones, it never replaces them.
          state.alias = {};
          Object.keys(DEFAULT_ALIASES).forEach(function (key) {
            state.alias[key] = DEFAULT_ALIASES[key].concat((j.columns && j.columns[key]) || []);
          });
        }
        var u = j && clean(j.sheet_csv_url || '');
        return u && !/PASTE|YOUR_/i.test(u) ? sheetUrl(u) : '';
      })
      .catch(function () { return ''; });
  }

  function variants(url) {
    // The two public readers of the same sheet: gviz export and File -> Export CSV.
    var one = url.replace(/\/gviz\/tq\?tqx=out:csv(&gid=\d+)?/, '/export?format=csv$1');
    var list = url.indexOf('/export?format=csv') > -1 ? [url] : [url];
    if (one !== url) list.push(one);
    return list;
  }

  function fromSheet(url) {
    var list = variants(sheetUrl(url)), attempt = function (i) {
      return fetch(list[i], { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
        .then(function (text) {
          var rows = /^\s*</.test(text) ? htmlRows(text) : csv(text);
          if (!looksLikeSheet(rows) || rows.length < 2) throw new Error('empty sheet');
          return rows;
        })
        .catch(function (error) { return i + 1 < list.length ? attempt(i + 1) : Promise.reject(error); });
    };
    return attempt(0);
  }

  function fromHtml(url) {
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
      .then(function (text) {
        var rows = htmlRows(text);
        if (!looksLikeSheet(rows)) throw new Error('empty html sheet');
        return rows;
      });
  }

  function fromFallback() {
    return fetch(S.fallbackUrl || 'data/prices-fallback.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('no fallback'); return r.json(); })
      .then(function (j) {
        var at = j && j.synced_at ? new Date(j.synced_at).getTime() : null;
        var groups;
        if (j && Array.isArray(j.rows)) groups = build(j.rows.map(function (row) { return Array.isArray(row) ? row : Object.keys(row).map(function (k) { return row[k]; }); }));
        else if (Array.isArray(j) && j.length && Array.isArray(j[0])) groups = build(j);
        else groups = normalizeFallback(Array.isArray(j) ? j : (j.groups || []));
        return { groups: groups, at: isNaN(at) ? null : at };
      });
  }

  function stamp(at) {
    return new Date(at).toLocaleString('ru-RU', { day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' });
  }

  function mountEl(mount) {
    if (!mount) return null;
    mount.innerHTML = '';
    var wrap = document.createElement('div');
    mount.appendChild(wrap);
    return wrap;
  }

  var EMPTY_NOTICE = '<div class="notice">Прайс лист в таблице пока пустой: строки услуг не найдены. ' +
    'Как только в листе появятся услуги с ценой, таблица на этой странице соберётся сама.</div>';

  function paint(res, mount) {
    if (!res.groups.length) { mount.innerHTML = EMPTY_NOTICE; meta(res.text, true); return; }
    render(res.groups, mount);
    meta(res.text, !!res.warn);
  }

  function cachedModel(cached) {
    return { groups: build(cached.rows), text: 'Цены обновлены ' + stamp(cached.at) + ' · источник: Google Таблица' };
  }

  /* ?prices=refresh reads the sheet right now, ignoring the once-a-day window. */
  function forced() { return /[?&]prices=refresh/i.test(location.search); }

  function init(mountSelector) {
    var host = document.querySelector(mountSelector || '#priceList');
    if (!host) return;
    var mount = mountEl(host) || host;
    var cached = readCache();

    // The stored snapshot is the page's content and it never expires on its own:
    // the sheet is re-read once a day, so prices survive even a broken link to Google.
    if (cached) {
      paint(cachedModel(cached), mount);
    } else {
      skeleton(mount);
      meta('Загружаем актуальные цены…');
    }
    load(forced()).then(function (res) { paint(res, mount); }, function (error) {
      mount.innerHTML = '<div class="notice">Не удалось загрузить прайс: ' + esc(error && error.message || 'ошибка сети') +
        '. Откройте страницу позже или проверьте ссылку на таблицу в <code>js/config.js</code>.</div>';
      meta('Прайс недоступен', true);
    });
  }

  /* Google Таблица only — a promise of raw rows; a read with services replaces the cache. */
  function live() {
    return resolveUrl().then(function (url) {
      var chain = url
        ? fromSheet(url).catch(function () { return S.htmlUrl ? fromHtml(sheetUrl(S.htmlUrl)) : Promise.reject(new Error('csv failed')); })
        : (S.htmlUrl ? fromHtml(sheetUrl(S.htmlUrl)) : Promise.reject(new Error('sheet not configured')));
      return chain.then(function (rows) {
        // A half-edited empty sheet must not wipe the prices visitors can already see.
        if (build(rows).length) writeCache(rows, url || S.htmlUrl);
        return rows;
      });
    });
  }

  /* Sheet -> cache -> bundled fallback, as a promise of {groups, text}. */
  function load(force) {
    var cached = readCache();
    if (!force && cached && Date.now() - cached.at < state.refreshMs) {
      return Promise.resolve(cachedModel(cached));
    }
    return live().then(function (rows) {
      return { groups: build(rows), text: 'Цены обновлены ' + stamp(Date.now()) + ' · источник: Google Таблица' };
    }).catch(function () {
      if (cached) return { groups: build(cached.rows), text: 'Показываем сохранённую копию от ' + stamp(cached.at) + ' — таблица временно недоступна', warn: true };
      return fromFallback().then(function (snap) {
        return { groups: snap.groups, text: 'Цены из снимка' + (snap.at ? ' от ' + stamp(snap.at) : '') + ' — таблица пока не загрузилась', warn: true };
      });
    });
  }

  /* Manual update: MimiPrices.refresh() re-reads the sheet and repaints the page. */
  function refresh(mountSelector) {
    var mount = document.querySelector(mountSelector || '#priceList');
    return load(true).then(function (res) { if (mount) paint(res, mount); return res; });
  }

  return { init: init, load: load, refresh: refresh, render: render, build: build, csv: csv, money: money, clean: clean };
})();
