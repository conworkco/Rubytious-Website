/* Rubytious — language (EN / TH) and theme (light / dark)
 *
 * Load in <head> WITHOUT defer, after i18n-th.js, so the saved theme is applied
 * before the page paints (no flash).
 *
 * How translation works
 *  - English is written in the HTML. Thai lives in assets/js/i18n-th.js as
 *    { "English text": "ข้อความภาษาไทย" }.
 *  - When Thai is on, every text node / placeholder / aria-label / title / alt whose
 *    English text matches a key is swapped. Content added later by JS is translated
 *    automatically (MutationObserver). Switching back restores the original English.
 *  - Elements with data-i18n="key" swap their whole innerHTML (for headlines that mix
 *    text and markup). Keys live in RUBY_TH_HTML.
 *  - Anything inside [data-no-i18n] is left alone.
 */
(function () {
  'use strict';
  var doc = document.documentElement;
  var KEY_LANG = 'ruby.lang', KEY_THEME = 'ruby.theme';

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------------- theme (runs immediately) ---------------- */
  var theme = get(KEY_THEME) || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function applyTheme(t) {
    theme = t;
    doc.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#171314' : '#B9232B');
  }
  applyTheme(theme);
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var follow = function (e) { if (!get(KEY_THEME)) { applyTheme(e.matches ? 'dark' : 'light'); paintControls(); } };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }

  /* ---------------- language ---------------- */
  var lang = get(KEY_LANG) || 'th';   // Thai by default; a visitor's own choice (TH/EN button) is remembered
  doc.setAttribute('lang', lang);
  setTimeout(function () { doc.classList.add('i18n-ready'); }, 1500); // safety: never leave the page hidden

  var TH = window.RUBY_TH || {};
  var TH_HTML = window.RUBY_TH_HTML || {};
  var PATTERNS = window.RUBY_TH_PATTERNS || [];
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, NOSCRIPT: 1, TEMPLATE: 1 };

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function lookup(en) {
    var k = norm(en);
    if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(TH, k)) return TH[k];
    for (var i = 0; i < PATTERNS.length; i++) {
      var m = k.match(PATTERNS[i][0]);
      if (m) return typeof PATTERNS[i][1] === 'function' ? PATTERNS[i][1].apply(null, m) : k.replace(PATTERNS[i][0], PATTERNS[i][1]);
    }
    return null;
  }
  /** t('English') → Thai when Thai is active, else the English string. */
  function t(en) { return lang === 'th' ? (lookup(en) || en) : en; }

  var origText = new WeakMap();   // text node → original English
  var origAttr = new WeakMap();   // element → { attr: English }
  var origHtml = new WeakMap();   // element → original innerHTML

  function skipped(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentNode) {
      if (SKIP[n.tagName] || n.hasAttribute('data-no-i18n')) return true;
    }
    return false;
  }

  function doText(node) {
    var en = origText.has(node) ? origText.get(node) : node.nodeValue;
    if (lang === 'th') {
      var th = lookup(en);
      if (th == null) return;
      if (!origText.has(node)) origText.set(node, en);
      var lead = en.match(/^\s*/)[0], trail = en.match(/\s*$/)[0];
      var next = lead + th + trail;
      if (node.nodeValue !== next) node.nodeValue = next;
    } else if (origText.has(node)) {
      if (node.nodeValue !== en) node.nodeValue = en;
      origText.delete(node);
    }
  }

  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var store = origAttr.get(el) || {};
      var cur = el.getAttribute(a);
      if (lang === 'th') {
        var en = store[a] !== undefined && cur === store['__th_' + a] ? store[a] : cur;
        var th = lookup(en);
        if (th == null) continue;
        store[a] = en; store['__th_' + a] = th; origAttr.set(el, store);
        if (cur !== th) el.setAttribute(a, th);
      } else if (store[a] !== undefined) {
        if (cur === store['__th_' + a]) el.setAttribute(a, store[a]);
        delete store[a]; delete store['__th_' + a];
      }
    }
  }

  function doHtml(el) {
    var key = el.getAttribute('data-i18n');
    if (!TH_HTML[key]) return;
    if (lang === 'th') {
      if (!origHtml.has(el)) origHtml.set(el, el.innerHTML);
      el.innerHTML = TH_HTML[key];
    } else if (origHtml.has(el)) {
      el.innerHTML = origHtml.get(el);
      origHtml.delete(el);
    }
  }

  function translate(root) {
    root = root || document.body;
    if (!root) return;
    if (root.nodeType === 3) { if (!skipped(root.parentNode)) doText(root); return; }
    if (root.nodeType !== 1 || skipped(root)) return;
    if (root.hasAttribute('data-i18n')) doHtml(root);
    var htmlEls = root.querySelectorAll('[data-i18n]');
    for (var h = 0; h < htmlEls.length; h++) if (!skipped(htmlEls[h])) doHtml(htmlEls[h]);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 1) {
          if (n.tagName === 'TEXTAREA') { doAttrs(n); return NodeFilter.FILTER_REJECT; } // placeholder yes, typed text no
          return (SKIP[n.tagName] || n.hasAttribute('data-no-i18n') || n.hasAttribute('data-i18n')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    if (root.nodeType === 1) doAttrs(root);
    for (var n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === 3) doText(n); else doAttrs(n);
    }
  }

  function translateHead() {
    var title = document.querySelector('title');
    if (title) {
      if (!title.__en) title.__en = title.textContent;
      title.textContent = lang === 'th' ? (lookup(title.__en) || title.__en) : title.__en;
    }
    var desc = document.querySelector('meta[name="description"]');
    if (desc) {
      if (!desc.__en) desc.__en = desc.getAttribute('content');
      desc.setAttribute('content', lang === 'th' ? (lookup(desc.__en) || desc.__en) : desc.__en);
    }
  }

  /* ---------------- controls ---------------- */
  var SUN = '<svg class="theme-ic-light" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
  var MOON = '<svg class="theme-ic-dark" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';

  function controlsHTML() {
    return '<div class="prefs" data-no-i18n>' +
      '<button type="button" class="pref-btn" data-toggle-lang></button>' +
      '<button type="button" class="pref-btn" data-toggle-theme>' + SUN + MOON + '</button>' +
    '</div>';
  }
  function paintControls() {
    var langBtns = document.querySelectorAll('[data-toggle-lang]');
    for (var i = 0; i < langBtns.length; i++) {
      var b = langBtns[i];
      b.innerHTML = '<span class="' + (lang === 'th' ? 'lang-on' : 'lang-off') + '">TH</span><span aria-hidden="true" style="opacity:.35">/</span><span class="' + (lang === 'en' ? 'lang-on' : 'lang-off') + '">EN</span>';
      b.setAttribute('aria-label', lang === 'th' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย');
      b.setAttribute('lang', lang === 'th' ? 'en' : 'th');
    }
    var themeBtns = document.querySelectorAll('[data-toggle-theme]');
    for (var j = 0; j < themeBtns.length; j++) {
      var dark = theme === 'dark';
      themeBtns[j].setAttribute('aria-label', lang === 'th' ? (dark ? 'เปลี่ยนเป็นธีมสว่าง' : 'เปลี่ยนเป็นธีมมืด') : (dark ? 'Switch to light theme' : 'Switch to dark theme'));
      themeBtns[j].setAttribute('aria-pressed', String(dark));
    }
  }

  function setLang(l) {
    if (l === lang) return;
    put(KEY_LANG, l);
    // Portal screens build dates and numbers in JS — reload so everything re-renders in the new language.
    var page = document.body && document.body.getAttribute('data-page');
    if (page && page !== 'login') { location.reload(); return; }
    lang = l;
    doc.setAttribute('lang', l);
    translate(document.body);
    translateHead();
    paintControls();
    document.dispatchEvent(new CustomEvent('ruby:lang', { detail: l }));
  }
  function setTheme(tm) { put(KEY_THEME, tm); applyTheme(tm); paintControls(); }

  document.addEventListener('click', function (e) {
    var l = e.target.closest && e.target.closest('[data-toggle-lang]');
    if (l) { setLang(lang === 'th' ? 'en' : 'th'); var keep = document.querySelector('[data-toggle-lang]'); if (keep && document.activeElement !== keep) l.focus(); return; }
    var th = e.target.closest && e.target.closest('[data-toggle-theme]');
    if (th) setTheme(theme === 'dark' ? 'light' : 'dark');
  });

  window.RubyPrefs = {
    t: t,
    lang: function () { return lang; },
    locale: function () { return lang === 'th' ? 'th-TH' : 'en-GB'; },
    theme: function () { return theme; },
    setLang: setLang,
    setTheme: setTheme,
    controlsHTML: controlsHTML,
    paintControls: paintControls,
    translate: translate
  };

  document.addEventListener('DOMContentLoaded', function () {
    // Pages without a nav/sidebar (e.g. login) get floating controls.
    if (document.body.hasAttribute('data-floating-prefs')) {
      var wrap = document.createElement('div');
      wrap.className = 'prefs-floating';
      wrap.innerHTML = controlsHTML();
      document.body.appendChild(wrap);
    }
    // Let site.js / portal.js render first, then translate.
    setTimeout(function () {
      paintControls();
      translateHead();
      translate(document.body);
      doc.classList.add('i18n-ready');
      new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var m = list[i];
          if (m.type === 'attributes') { if (lang === 'th' && !skipped(m.target)) doAttrs(m.target); continue; }
          for (var k = 0; k < m.addedNodes.length; k++) {
            var n = m.addedNodes[k];
            if (n.nodeType === 1 && n.querySelector && n.querySelector('[data-toggle-lang],[data-toggle-theme]')) paintControls();
            if (lang === 'th') translate(n);
          }
        }
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRS });
    }, 0);
  });
})();
