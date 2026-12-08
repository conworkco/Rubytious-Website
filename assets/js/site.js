/* Rubytious public website — shared behaviour
   - renders the navigation and footer (one source for every page)
   - mobile menu, Our Work filter, Contact form validation, case-study TOC */
(function () {
  'use strict';

  var ICON = {
    arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    lock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>',
    menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    fb: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z"/></svg>',
    ig: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" fill="currentColor"/></svg>',
    li: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 10.5V16M8 7.8v.1M11.5 16v-5.5M11.5 13a2.5 2.5 0 0 1 5 0v3"/></svg>',
    line: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4C7 4 3 7.2 3 11.2c0 3.6 3.2 6.6 7.5 7.1l-.4 2.2 3.4-2.2C17.8 17.6 21 14.7 21 11.2 21 7.2 17 4 12 4z"/></svg>'
  };
  window.RUBY_ICON = ICON;

  /* ---- Site config: replace the bracketed values before launch ---- */
  var SITE = {
    email: 'conwork.co@gmail.com',
    description: 'Rubytious is a product-driven technology startup founded by undergraduate students, building digital products of our own.',
    tagline: 'Ideas into Products. Ambition into Reality.',
    social: [
      { name: 'Facebook', label: 'Con-Work', url: 'https://www.facebook.com/profile.php?id=61591436266944', icon: 'fb' },
      { name: 'Instagram', label: '@conwork.platform', url: 'https://www.instagram.com/conwork.platform/', icon: 'ig' }
    ]
  };

  var PAGES = [
    { id: 'home', label: 'Home', href: 'index.html' },
    { id: 'about', label: 'About Us', href: 'about.html' },
    { id: 'work', label: 'Our Work', href: 'work.html' },
    { id: 'team', label: 'Our Team', href: 'team.html' },
    { id: 'contact', label: 'Contact Us', href: 'contact.html' }
  ];

  function navLinks(active) {
    return PAGES.map(function (p) {
      var on = p.id === active;
      return '<a href="' + p.href + '" class="navlink' + (on ? ' is-active' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + p.label + '</a>';
    }).join('');
  }

  function renderHeader() {
    var el = document.getElementById('site-header');
    if (!el) return;
    var active = el.getAttribute('data-active') || '';
    el.className = 'site-nav';
    el.innerHTML =
      '<nav aria-label="Main" class="wrap" style="display:flex;align-items:center;justify-content:space-between;gap:24px;height:80px">' +
        '<a href="index.html" aria-label="Rubytious — home" style="display:flex;align-items:center;flex:none">' +
          '<img class="logo-blend" src="assets/img/rubytious-logo.png?v=20261209m" alt="Rubytious" width="83" height="62" style="height:62px;width:auto">' +
        '</a>' +
        '<div class="nav-desktop" style="align-items:center;gap:34px;margin-left:auto">' + navLinks(active) +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px">' + (window.RubyPrefs ? RubyPrefs.controlsHTML() : '') +
        '<button class="icon-btn nav-mobile-btn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-menu" style="border-radius:999px">' + ICON.menu + '</button>' +
      '</div>' +
      '</nav>' +
      '<div id="mobile-menu" class="wrap mobile-menu" hidden>' + navLinks(active) + '</div>';

    var btn = el.querySelector('.nav-mobile-btn');
    var menu = el.querySelector('#mobile-menu');
    btn.addEventListener('click', function () {
      var open = menu.hidden;
      menu.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      btn.innerHTML = open ? ICON.close : ICON.menu;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { btn.click(); btn.focus(); }
    });
  }

  function renderFooter() {
    var el = document.getElementById('site-footer');
    if (!el) return;
    el.className = 'site-footer';
    var social = SITE.social.map(function (s) {
      return '<a href="' + s.url + '" class="soc-ic" target="_blank" rel="noopener" aria-label="Rubytious on ' + s.name + '">' + ICON[s.icon] + '</a>';
    }).join('');
    el.innerHTML =
      '<div aria-hidden="true" style="position:absolute;right:-120px;top:-160px;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(185,35,43,.35),transparent 65%)"></div>' +
      '<div class="wrap" style="position:relative;padding-top:80px;padding-bottom:40px;display:flex;flex-direction:column;gap:56px">' +
        '<div class="foot-grid">' +
          '<div style="display:flex;flex-direction:column;gap:20px;max-width:340px">' +
            '<a href="index.html" aria-label="Rubytious — home" style="display:inline-flex;width:fit-content;background:#FDF7E8;border-radius:20px;padding:10px 16px">' +
              '<img class="logo-blend" src="assets/img/rubytious-logo.png?v=20261209m" alt="Rubytious" style="height:76px;width:auto"></a>' +
            '<p style="margin:0;color:rgba(249,244,232,.72);font-size:15px">' + SITE.description + '</p>' +
            '<p style="margin:0;color:#F3A7A1;font-family:var(--f-head);font-weight:700;font-size:14px">' + SITE.tagline + '</p>' +
          '</div>' +
          '<nav aria-label="Footer" style="display:flex;flex-direction:column;gap:12px"><p class="eyebrow" style="color:#F3A7A1">Explore</p>' +
            PAGES.map(function (p) { return '<a href="' + p.href + '">' + p.label + '</a>'; }).join('') +
            '<a href="portal/login.html" style="color:rgba(249,244,232,.7)">Team Login</a></nav>' +
          '<div style="display:flex;flex-direction:column;gap:12px"><p class="eyebrow" style="color:#F3A7A1">Contact</p>' +
            '<a href="mailto:' + SITE.email + '" style="color:rgba(249,244,232,.85)">' + SITE.email + '</a>' +
            SITE.social.map(function (s) { return '<a href="' + s.url + '" target="_blank" rel="noopener" style="color:rgba(249,244,232,.85)">' + s.name + ': ' + s.label + '</a>'; }).join('') + '</div>' +
          '<div style="display:flex;flex-direction:column;gap:12px"><p class="eyebrow" style="color:#F3A7A1">Follow</p>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap">' + social + '</div></div>' +
        '</div>' +
        '<div style="height:1px;background:rgba(249,244,232,.14)"></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;font-size:14px;color:rgba(249,244,232,.65)">' +
          '<p style="margin:0">© ' + new Date().getFullYear() + ' Rubytious. All rights reserved.</p>' +
          '<div style="display:flex;gap:24px"><a href="#" style="color:rgba(249,244,232,.8)">Privacy Policy</a><a href="#" style="color:rgba(249,244,232,.8)">Terms of Use</a></div>' +
        '</div>' +
      '</div>';
  }

  /* ---- Our Work: category filter ---- */
  function initWorkFilter() {
    var group = document.querySelector('[data-filter-group]');
    if (!group) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-category]'));
    var count = document.querySelector('[data-filter-count]');
    var pattern = ['s7', 's5 drop', 's12', 's5', 's7'];
    function apply(cat) {
      var shown = cards.filter(function (c) { return cat === 'all' || c.getAttribute('data-category') === cat; });
      cards.forEach(function (c) { c.hidden = shown.indexOf(c) === -1; });
      if (!group.hasAttribute('data-keep-layout'))       shown.forEach(function (c, i) {
        c.classList.remove('s7', 's5', 's12', 'drop');
        (shown.length === 1 ? 's12' : pattern[i % pattern.length]).split(' ').forEach(function (k) { c.classList.add(k); });
      });
      if (count) { var noun = count.getAttribute('data-noun') || 'project'; count.textContent = shown.length + ' ' + noun + (shown.length === 1 ? '' : 's'); }
      group.querySelectorAll('button').forEach(function (b) {
        var on = b.getAttribute('data-filter') === cat;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }
    group.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-filter]');
      if (b) apply(b.getAttribute('data-filter'));
    });
    apply('all');
  }

  /* ---- Contact form validation ---- */
  function initContactForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var success = document.getElementById('contact-success');
    var summary = document.getElementById('form-summary');
    var msg = form.elements.message;
    var counter = document.getElementById('msg-count');
    // pre-select the subject when arriving from a service link, e.g. contact.html?subject=photo-video
    var want = new URLSearchParams(location.search).get('subject');
    if (want && form.elements.subject.querySelector('option[value="' + want.replace(/[^a-z0-9-]/gi, '') + '"]')) form.elements.subject.value = want;
    var tried = false;
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function rules() {
      var f = form.elements, e = {};
      if (!f.name.value.trim()) e.name = 'Please enter your full name.';
      if (!f.email.value.trim()) e.email = 'Please enter your email address.';
      else if (!EMAIL.test(f.email.value.trim())) e.email = 'That email address doesn’t look right.';
      if (!f.subject.value) e.subject = 'Please choose a subject.';
      if (f.message.value.trim().length < 10) e.message = 'Please write at least 10 characters.';
      else if (f.message.value.length > 2000) e.message = 'Please keep it under 2,000 characters.';
      if (!f.consent.checked) e.consent = 'Please agree so we can reply to you.';
      return e;
    }
    function show(errs) {
      ['name', 'email', 'subject', 'message', 'consent'].forEach(function (k) {
        var input = form.elements[k];
        var out = document.getElementById('e-' + k);
        if (errs[k]) {
          out.textContent = errs[k]; out.hidden = false;
          input.setAttribute('aria-invalid', 'true');
          if (k !== 'consent') input.classList.add('is-error');
        } else {
          out.textContent = ''; out.hidden = true;
          input.removeAttribute('aria-invalid');
          input.classList.remove('is-error');
        }
      });
      var n = Object.keys(errs).length;
      summary.hidden = !(tried && n);
      summary.textContent = 'Please check the ' + n + ' highlighted field' + (n === 1 ? '' : 's') + ' below.';
    }
    form.addEventListener('input', function () {
      if (counter) counter.textContent = msg.value.length + ' / 2000';
      if (tried) show(rules());
    });
    form.addEventListener('change', function () { if (tried) show(rules()); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      tried = true;
      var errs = rules();
      show(errs);
      var keys = Object.keys(errs);
      if (keys.length) { form.elements[keys[0]].focus(); return; }

      var btn = form.querySelector('[type=submit]');
      btn.disabled = true; btn.firstChild.textContent = 'Sending… ';
      var data = Object.fromEntries(new FormData(form).entries());
      var endpoint = form.getAttribute('action');
      var send = endpoint && endpoint !== '#'
        ? fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); })
        : new Promise(function (res) { setTimeout(res, 600); }); // no endpoint configured yet

      send.then(function () {
        document.getElementById('success-name').textContent = (data.name.trim().split(' ')[0]) || 'there';
        document.getElementById('success-email').textContent = data.email;
        form.hidden = true; success.hidden = false;
        success.querySelector('h2').focus();
      }).catch(function () {
        summary.hidden = false;
        summary.textContent = 'Sorry — your message could not be sent. Please try again or email us directly.';
      }).finally(function () {
        btn.disabled = false; btn.firstChild.textContent = 'Send message ';
      });
    });
    var again = document.getElementById('send-another');
    if (again) again.addEventListener('click', function () {
      form.reset(); tried = false; show({});
      if (counter) counter.textContent = '0 / 2000';
      success.hidden = true; form.hidden = false;
      form.elements.name.focus();
    });
  }

  /* ---- Case study: highlight current section in the TOC ---- */
  function initToc() {
    var toc = document.querySelector('.toc');
    if (!toc || !('IntersectionObserver' in window)) return;
    var links = {};
    toc.querySelectorAll('a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          Object.keys(links).forEach(function (k) { links[k].classList.toggle('is-active', k === en.target.id); });
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    Object.keys(links).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---- Our Team: member showcase (arrows, thumbnails, keyboard, swipe) ---- */
  function initTeamShowcase() {
    var root = document.querySelector('.ts');
    if (!root) return;
    var thumbs = Array.prototype.slice.call(root.querySelectorAll('.ts-thumb'));
    var strip = root.querySelector('.ts-thumbs');
    var img = root.querySelector('.ts-img');
    var isFullMode = root.getAttribute('data-team-mode') === 'full';
    var el = {
      group: root.querySelector('.ts-group'), name: root.querySelector('.ts-name'),
      role: root.querySelector('.ts-role'), abbr: root.querySelector('.ts-abbr'),
      nick: root.querySelector('.ts-nick'), bio: root.querySelector('.ts-bio'),
      more: root.querySelector('.ts-more')
    };
    // the big name and "View work" both open the member's own page (member.html?id=…)
    function setLinks(b) {
      var id = b && b.getAttribute('data-member-id');
      if (el.more) { el.more.hidden = !id; if (id) el.more.href = 'member.html?id=' + encodeURIComponent(id); }
      if (id && !el.name.querySelector('a')) el.name.innerHTML = '<a class="ts-name-link" href="member.html?id=' + encodeURIComponent(id) + '">' + el.name.innerHTML + '</a>';
    }
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var tr = function (s) { return window.RubyPrefs ? RubyPrefs.t(s) : s; };
    var cur = Math.max(0, thumbs.findIndex(function (b) { return b.getAttribute('aria-current') === 'true'; }));

    function preloadThumbs() {
      thumbs.forEach(function (b) { var src = b.getAttribute('data-img'); if (src) { var p = new Image(); p.src = src; } });
    }
    // preload the big portraits so switching is instant
    preloadThumbs();
    setLinks(thumbs[cur]);

    function show(i, dir) {
      if (!thumbs.length) return;
      i = (i + thumbs.length) % thumbs.length;
      if (i === cur && dir !== 0) return;
      var b = thumbs[i];
      thumbs.forEach(function (t, k) { t.setAttribute('aria-current', String(k === i)); });
      var esc = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      // keep first name and surname each unbroken (Thai has no spaces inside a name)
      var nw = function (n) { return esc(n).split(' ').map(function (w) { return '<span class="nw">' + w + '</span>'; }).join(' '); };
      var bil = function (th, en) { return '<span class="l-th" lang="th">' + th + '</span><span class="l-en" lang="en">' + en + '</span>'; };
      el.group.textContent = b.getAttribute('data-group');
      el.name.innerHTML = bil(nw(b.getAttribute('data-name-th')), nw(b.getAttribute('data-name-en')));
      el.nick.innerHTML = bil('(' + esc(b.getAttribute('data-nick-th')) + ')', '(' + esc(b.getAttribute('data-nick-en')) + ')');
      el.role.textContent = b.getAttribute('data-title');
      el.abbr.textContent = b.getAttribute('data-abbr');
      if (el.bio) {
        var bioTh = isFullMode ? (b.getAttribute('data-bio-th') || '').trim() : '';
        var bioEn = isFullMode ? (b.getAttribute('data-bio-en') || '').trim() : '';
        if (bioTh || bioEn) {
          el.bio.innerHTML = bil(esc(bioTh || bioEn), esc(bioEn || bioTh));
          el.bio.hidden = false;
        } else {
          el.bio.innerHTML = '';
          el.bio.hidden = true;
        }
      }
      setLinks(b);
      img.src = b.getAttribute('data-img');
      img.alt = b.getAttribute('data-name-en') + ' (' + b.getAttribute('data-name-th') + '), ' + tr(b.getAttribute('data-title'));
      root.style.setProperty('--ts-dx', (dir < 0 ? -40 : 40) + 'px');
      root.classList.remove('anim'); void root.offsetWidth; root.classList.add('anim');
      // keep the active thumbnail visible in the strip (horizontal scroll only)
      var left = b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2;
      strip.scrollTo({ left: left, behavior: reduce ? 'auto' : 'smooth' });
      cur = i;
    }

    strip.addEventListener('click', function (e) {
      var b = e.target.closest('.ts-thumb');
      if (!b) return;
      var k = thumbs.indexOf(b);
      if (k > -1) show(k, k < cur ? -1 : 1);
    });
    root.querySelector('.ts-prev').addEventListener('click', function () { show(cur - 1, -1); });
    root.querySelector('.ts-next').addEventListener('click', function () { show(cur + 1, 1); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1, -1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1, 1); }
    });
    // swipe on touch screens
    var x0 = null, stage = root.querySelector('.ts-stage');
    stage.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
    // #ops in the URL opens the first Operations Team member
    function fromHash() {
      if (location.hash !== '#ops') return;
      var firstOps = thumbs.findIndex(function (b) { return b.getAttribute('data-group') === 'Operations Team'; });
      if (firstOps > -1) show(firstOps, 0);
    }
    fromHash();
    window.addEventListener('hashchange', fromHash);

    window.RubyTeamShowcase = {
      refresh: function () {
        thumbs = Array.prototype.slice.call(root.querySelectorAll('.ts-thumb'));
        preloadThumbs();
        cur = Math.max(0, thumbs.findIndex(function (b) { return b.getAttribute('aria-current') === 'true'; }));
        show(cur, 0);
      }
    };
  }

  /* ---- Scroll reveal fallback for browsers without scroll-driven animations ---- */
  function initReveal() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || (window.CSS && CSS.supports('animation-timeline: view()')) || !('IntersectionObserver' in window)) return;
    var els = document.querySelectorAll('.reveal');
    els.forEach(function (el) { el.style.opacity = '0'; el.style.transform = 'translateY(32px)'; el.style.transition = 'opacity .9s cubic-bezier(.2,.7,.2,1), transform .9s cubic-bezier(.2,.7,.2,1)'; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.style.opacity = ''; en.target.style.transform = ''; io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderHeader();
    renderFooter();
    initWorkFilter();
    initContactForm();
    initToc();
    initTeamShowcase();
    initReveal();
  });
})();
