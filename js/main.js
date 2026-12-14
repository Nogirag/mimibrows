(function () {
  var cfg = window.MIMI || {};

  function fill(node, value) {
    if (!node) return;
    if (node.tagName === 'A' && node.hasAttribute('data-href')) node.setAttribute('href', value);
    else node.textContent = value;
  }

  document.querySelectorAll('[data-bind]').forEach(function (node) {
    var path = node.getAttribute('data-bind').split('.');
    var value = path.reduce(function (acc, key) { return acc && acc[key]; }, cfg);
    if (value === undefined || value === null || value === '') {
      if (node.tagName === 'A') node.closest('li, p, div') && node.closest('li, p, div').setAttribute('hidden', '');
      return;
    }
    fill(node, value);
  });

  // Year in footer.
  document.querySelectorAll('[data-year]').forEach(function (n) { n.textContent = new Date().getFullYear(); });

  // Mobile nav.
  var burger = document.querySelector('.burger');
  var nav = document.querySelector('.nav');
  if (burger && nav) {
    var burgerIcon = burger.querySelector('ion-icon');
    function setNavOpen(open) {
      nav.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (burgerIcon) burgerIcon.setAttribute('name', open ? 'close-outline' : 'menu-outline');
    }

    burger.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setNavOpen(!nav.classList.contains('open'));
    });

    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setNavOpen(false);
    });

    document.addEventListener('click', function (e) {
      if (!nav.classList.contains('open')) return;
      if (nav.contains(e.target) || burger.contains(e.target)) return;
      setNavOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setNavOpen(false);
        burger.focus();
      }
    });
  }

  // Highlight current page in nav.
  var here = location.pathname.split('/').pop().replace(/\.html$/i, '') || 'index';
  document.querySelectorAll('.nav a').forEach(function (a) {
    var target = (a.getAttribute('href') || '').split('/').pop().replace(/\.html$/i, '') || 'index';
    if (target === here) a.classList.add('active');
  });

  // Lightweight booking form: composes a messenger message, no backend needed.
  document.querySelectorAll('form[data-messenger]').forEach(function (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var lines = [form.getAttribute('data-messenger-prefix') || 'Здравствуйте! Хочу записаться.'];
      Array.prototype.forEach.call(form.elements, function (control) {
        if (!control.name || control.disabled || control.type === 'submit' || control.type === 'button') return;
        var value = control.type === 'checkbox' || control.type === 'radio'
          ? (control.checked ? (control.value || 'да') : '')
          : control.value;
        if (value === '' || value == null) return;
        if (control.tagName === 'SELECT' && control.selectedIndex < 0) return;
        var labelEl = form.querySelector('label[for="' + control.id + '"]');
        var key = (labelEl && labelEl.dataset.label) || control.name;
        lines.push(key + ': ' + value);
      });
      var text = encodeURIComponent(lines.join('\n'));
      var base = form.getAttribute('data-messenger') === 'telegram'
        ? (cfg.telegramHref || 'https://t.me/')
        : (cfg.whatsappHref || 'https://wa.me/');
      var sep = base.indexOf('?') > -1 ? '&' : '?';
      var url = base.indexOf('t.me') > -1 ? base + '?text=' + text : base + sep + 'text=' + text;
      document.getElementById('formResult') && (document.getElementById('formResult').innerHTML =
        '<div class="form-ok">Почти готово! Нажмите <a href="' + url + '" target="_blank" rel="noopener">отправить сообщение</a> — оно уже заполнено.</div>');
      window.open(url, '_blank', 'noopener');
    });
  });
})();
