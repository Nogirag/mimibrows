(function () {
  var KEY = 'mimi_consent_v1';
  var cfg = window.MIMI || {};
  var metrikaId = cfg.metrikaId;
  var metrikaLoaded = false;

  function getChoice() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function setChoice(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* no-op */ }
  }
  function hasAnalyticsConsent() {
    return getChoice() === 'granted';
  }

  function loadConsentScripts() {
    if (!hasAnalyticsConsent()) return;
    var nodes = document.querySelectorAll('script[type="text/plain"][data-consent="analytics"][data-src]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.getAttribute('data-loaded') === '1') continue;
      var s = document.createElement('script');
      s.src = node.getAttribute('data-src');
      s.async = true;
      var charset = node.getAttribute('data-charset');
      if (charset) s.charset = charset;
      node.parentNode.insertBefore(s, node.nextSibling);
      node.setAttribute('data-loaded', '1');
    }
  }

  function loadMetrika() {
    if (metrikaLoaded || !metrikaId || !hasAnalyticsConsent()) return;
    if (window.ym && window.__mimiMetrikaInited) { metrikaLoaded = true; return; }
    metrikaLoaded = true;
    (function(m,e,t,r,i,k,a){
      m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
      m[i].l=1*new Date();
      for (var j = 0; j < e.scripts.length; j++) { if (e.scripts[j].src === r) { return; } }
      k=e.createElement(t); a=e.getElementsByTagName(t)[0]; k.async=1; k.src=r; a.parentNode.insertBefore(k,a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');

    window.ym(metrikaId, 'init', {
      clickmap: true,
      referrer: document.referrer,
      url: location.href,
      accurateTrackBounce: true,
      trackLinks: true
    });
    window.__mimiMetrikaInited = true;
  }

  function clearAnalyticsStorage() {
    try { localStorage.removeItem('mimi:prices:v1'); localStorage.removeItem('mimi_prices_v1'); } catch (e) { /* no-op */ }
  }

  function removeBanner() {
    var el = document.getElementById('cookie-consent-banner');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function showBanner() {
    if (getChoice() || document.getElementById('cookie-consent-banner')) return;
    var banner = document.createElement('div');
    banner.id = 'cookie-consent-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-live', 'polite');
    banner.setAttribute('aria-label', 'Согласие на обработку данных');
    banner.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:760px;margin:0 auto;background:#1f1a17;color:#fff;padding:16px 18px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;display:flex;gap:14px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;';
    banner.innerHTML = ''
      + '<div style="flex:1 1 320px;min-width:240px;">'
      +   '<strong style="display:block;margin-bottom:6px;font-size:15px;">Cookies и статистика</strong>'
      +   '<span>Мы используем cookies и сервис Яндекс Метрика для обезличенной статистики и улучшения работы сайта. Вы можете принять или отклонить сбор статистики. '
      +   '<a href="' + (cfg.base || '') + 'pages/privacy.html" style="color:#f0d7c3;text-decoration:underline;">Подробнее</a></span>'
      + '</div>'
      + '<div style="display:flex;gap:8px;align-items:center;flex-shrink:0;">'
      +   '<button type="button" id="cookie-consent-decline" style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.45);padding:10px 14px;border-radius:10px;cursor:pointer;font:inherit;">Отклонить</button>'
      +   '<button type="button" id="cookie-consent-accept" style="background:#f0d7c3;color:#1f1a17;border:0;padding:10px 14px;border-radius:10px;cursor:pointer;font:inherit;font-weight:600;">Принять</button>'
      + '</div>';
    document.body.appendChild(banner);

    document.getElementById('cookie-consent-accept').addEventListener('click', function () {
      setChoice('granted');
      removeBanner();
      onGranted();
      window.dispatchEvent(new CustomEvent('mimi:consent', { detail: { analytics: true } }));
    });
    document.getElementById('cookie-consent-decline').addEventListener('click', function () {
      setChoice('denied');
      clearAnalyticsStorage();
      removeBanner();
      window.dispatchEvent(new CustomEvent('mimi:consent', { detail: { analytics: false } }));
    });
  }

  window.MimiConsent = {
    hasAnalyticsConsent: hasAnalyticsConsent,
    getChoice: getChoice,
    loadMetrika: loadMetrika
  };

  function onGranted() {
    loadMetrika();
    loadConsentScripts();
  }

  if (hasAnalyticsConsent()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', onGranted);
    } else {
      onGranted();
    }
  } else if (getChoice() !== 'denied') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', showBanner);
    } else {
      showBanner();
    }
  } else {
    clearAnalyticsStorage();
  }
})();
