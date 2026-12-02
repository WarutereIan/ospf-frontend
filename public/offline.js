/*
 * Script for /offline.html (served by the service worker when the app cannot
 * start without a network). External file because the CSP forbids inline JS.
 * - Shows only the language the person chose (English unless they picked Kiswahili).
 * - Reloads the page as soon as the network is back.
 */
(function () {
  var lang = 'en';
  try {
    if (window.localStorage.getItem('ofsp.language') === 'sw') lang = 'sw';
  } catch (e) {
    /* storage blocked: English */
  }
  document.documentElement.lang = lang;
  var sections = document.querySelectorAll('section[lang]');
  for (var i = 0; i < sections.length; i++) {
    if (sections[i].getAttribute('lang') !== lang) sections[i].hidden = true;
  }

  var reloading = false;
  function retry() {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  }
  window.addEventListener('online', retry);
  // `online` is not fired everywhere (and the radio may be up with no data): check now and then.
  window.setInterval(function () {
    if (navigator.onLine === false) return;
    fetch('/', { method: 'HEAD', cache: 'no-store' })
      .then(function (response) {
        if (response.ok) retry();
      })
      .catch(function () {
        /* still offline */
      });
  }, 15000);
})();
