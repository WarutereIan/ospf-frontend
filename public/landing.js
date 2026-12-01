/* Landing page language: saved choice (shared with the app), else the phone's language. */
(function () {
  var KEY = "ofsp.language";
  var root = document.documentElement;
  function saved() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }
  function apply(lang) {
    root.setAttribute("data-lang", lang);
    root.setAttribute("lang", lang);
    var title = root.getAttribute("data-title-" + lang);
    if (title) document.title = title;
    var buttons = document.querySelectorAll("[data-set-lang]");
    for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute("aria-pressed", String(buttons[i].getAttribute("data-set-lang") === lang));
  }
  var lang = saved();
  if (lang !== "en" && lang !== "sw") {
    var langs = navigator.languages || [navigator.language || "en"];
    lang = "en";
    for (var j = 0; j < langs.length; j++) if (/^sw\b/i.test(langs[j])) { lang = "sw"; break; }
  }
  apply(lang);
  document.addEventListener("DOMContentLoaded", function () {
    apply(root.getAttribute("data-lang") || lang);
    document.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-set-lang]") : null;
      if (!b) return;
      var next = b.getAttribute("data-set-lang");
      try {
        localStorage.setItem(KEY, next);
      } catch (err) {
        /* private mode: the choice lasts for this page only */
      }
      apply(next);
    });
  });
})();
