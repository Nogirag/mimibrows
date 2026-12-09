import json, os

path = r'C:\Users\val\Desktop\QODE\mimibrows\pages\uslugi.html'
html = open(path, 'r', encoding='utf-8').read()

old = r'''<script src="../js/main.js"></script>
<script>
  (function () {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.svc-tab[data-target]'));
    var groups = Array.prototype.slice.call(document.querySelectorAll('.svc-group[data-group]'));
    var wrap = document.getElementById('servicesTabsWrap');
    var header = document.querySelector('.site-header');
    if (!tabs.length || !groups.length) return;

    function headerH() { return header ? header.offsetHeight : 70; }
    function tabsH() { return wrap ? wrap.offsetHeight : 0; }
    function offset() { return headerH() + tabsH() + 16; }

    function setActive(id) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-target') === id;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }

    function scrollToGroup(id) {
      var el = document.getElementById(id);
      if (!el) return;
      var top = el.getBoundingClientRect().top + window.pageYOffset - offset();
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
    }

    tabs.forEach(function (tab) {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', tab.classList.contains('is-active') ? 'true' : 'false');
      tab.addEventListener('click', function () {
        var id = tab.getAttribute('data-target');
        setActive(id);
        scrollToGroup(id);
        try { tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
      });
    });

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        var marker = window.pageYOffset + offset() + 40;
        var current = groups[0].getAttribute('data-group');
        for (var i = 0; i < groups.length; i++) {
          var g = groups[i];
          var top = g.offsetTop;
          var bottom = top + g.offsetHeight;
          if (marker >= top && marker < bottom) { current = g.getAttribute('data-group'); break; }
        }
        if ((window.innerHeight + window.pageYOffset) >= (document.body.offsetHeight - 60)) {
          current = groups[groups.length - 1].getAttribute('data-group');
        }
        setActive(current);
        var activeTab = null;
        for (var k = 0; k < tabs.length; k++) { if (tabs[k].classList.contains('is-active')) { activeTab = tabs[k]; break; } }
        if (activeTab) {
          var nav = activeTab.parentNode;
          var tabLeft = activeTab.offsetLeft;
          var tabRight = tabLeft + activeTab.offsetWidth;
          var navLeft = nav.scrollLeft;
          var navRight = navLeft + nav.clientWidth;
          if (tabLeft < navLeft || tabRight > navRight) {
            try { activeTab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
          }
        }
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    function applyHash() {
      var id = (location.hash || '').replace('#', '');
      if (!id) return;
      var exists = false;
      for (var i = 0; i < groups.length; i++) { if (groups[i].getAttribute('data-group') === id) { exists = true; break; } }
      if (exists) { setActive(id); setTimeout(function () { scrollToGroup(id); }, 60); }
    }
    window.addEventListener('hashchange', applyHash);
    applyHash();
    onScroll();
  })();
</script>'''

new = r'''<script src="../js/main.js"></script>
<script src="../js/prices.js"></script>
<script>
  (function () {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.svc-tab[data-target]'));
    var groups = Array.prototype.slice.call(document.querySelectorAll('.svc-group[data-group]'));
    var wrap = document.getElementById('servicesTabsWrap');
    var header = document.querySelector('.site-header');
    if (!tabs.length || !groups.length) return;

    function headerH() { return header ? header.offsetHeight : 70; }
    function tabsH() { return wrap ? wrap.offsetHeight : 0; }
    function offset() { return headerH() + tabsH() + 16; }

    function setActive(id) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-target') === id;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }

    function scrollToGroup(id) {
      var el = document.getElementById(id);
      if (!el) return;
      var top = el.getBoundingClientRect().top + window.pageYOffset - offset();
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
    }

    tabs.forEach(function (tab) {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', tab.classList.contains('is-active') ? 'true' : 'false');
      tab.addEventListener('click', function () {
        var id = tab.getAttribute('data-target');
        setActive(id);
        scrollToGroup(id);
        try { tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
      });
    });

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        var marker = window.pageYOffset + offset() + 40;
        var current = groups[0].getAttribute('data-group');
        for (var i = 0; i < groups.length; i++) {
          var g = groups[i];
          var top = g.offsetTop;
          var bottom = top + g.offsetHeight;
          if (marker >= top && marker < bottom) { current = g.getAttribute('data-group'); break; }
        }
        if ((window.innerHeight + window.pageYOffset) >= (document.body.offsetHeight - 60)) {
          current = groups[groups.length - 1].getAttribute('data-group');
        }
        setActive(current);
        var activeTab = null;
        for (var k = 0; k < tabs.length; k++) { if (tabs[k].classList.contains('is-active')) { activeTab = tabs[k]; break; } }
        if (activeTab) {
          var nav = activeTab.parentNode;
          var tabLeft = activeTab.offsetLeft;
          var tabRight = tabLeft + activeTab.offsetWidth;
          var navLeft = nav.scrollLeft;
          var navRight = navLeft + nav.clientWidth;
          if (tabLeft < navLeft || tabRight > navRight) {
            try { activeTab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
          }
        }
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    function applyHash() {
      var id = (location.hash || '').replace('#', '');
      if (!id) return;
      var exists = false;
      for (var i = 0; i < groups.length; i++) { if (groups[i].getAttribute('data-group') === id) { exists = true; break; } }
      if (exists) { setActive(id); setTimeout(function () { scrollToGroup(id); }, 60); }
    }
    window.addEventListener('hashchange', applyHash);
    applyHash();
    onScroll();

    // ---- Price sync from Google Sheet by service name ----
    function normName(s) {
      return String(s || '')
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^a-zа-я0-9]+/g, ' ')
        .trim();
    }

    function applyPricesFromSheet() {
      if (!window.MimiPrices || !window.MimiPrices.load) return;
      window.MimiPrices.load().then(function (res) {
        var groups = (res && res.groups) || [];
        var map = {};
        groups.forEach(function (g) {
          (g.items || []).forEach(function (it) {
            var key = normName(it.name);
            if (key && it.price) map[key] = it.price;
          });
        });
        if (!Object.keys(map).length) return;

        var nodes = document.querySelectorAll('[data-price-for]');
        var updated = 0;
        nodes.forEach(function (node) {
          var key = normName(node.getAttribute('data-price-for'));
          if (key && map[key]) {
            node.textContent = map[key];
            updated++;
          }
        });

        var meta = document.getElementById('priceSyncMeta');
        if (meta) {
          meta.textContent = updated > 0
            ? ('Цены обновлены из Google Таблицы (' + updated + ' поз.).')
            : 'Цены показаны по данным сайта (совпадений с таблицей не найдено).';
          meta.style.display = 'block';
        }
      }).catch(function () {
        var meta = document.getElementById('priceSyncMeta');
        if (meta) { meta.textContent = 'Показаны цены по данным сайта (таблица недоступна).'; meta.style.display = 'block'; }
      });
    }

    applyPricesFromSheet();
  })();
</script>'''

if old not in html:
    print('NOT FOUND')
    # debug
    import sys
    sys.exit(1)
open(path, 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
print('ok')
