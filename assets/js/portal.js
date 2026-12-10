/* Rubytious Team Portal — front-end prototype
 *
 * Everything is stored in Firebase (see assets/js/portal-auth.js, which exposes window.RubyAuth),
 * so a member sees the same data on every device. localStorage is only a fast local copy.
 * Browser-side role checks are NOT security: protect data with Firestore Security Rules.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ helpers */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function store(key, val) {
    try {
      if (val === undefined) { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; }
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  function sess(key, val) {
    try {
      if (val === undefined) { var raw = sessionStorage.getItem(key); return raw ? JSON.parse(raw) : null; }
      if (val === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hm(ts) { if (!ts) return '—'; var d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dur(mins) { return Math.floor(mins / 60) + 'h ' + pad(mins % 60) + 'm'; }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function baht(n) { return '฿' + Number(n).toLocaleString(RubyPrefs.locale()); }

  /* ------------------------------------------------------------------ roles & permissions */
  var ROLES = {
    admin: 'Administrator',
    exec: 'Executive / Management',
    finance: 'Finance Team',
    member: 'Team Member'
  };
  var ROLE_KEYS = ['admin', 'exec', 'finance', 'member'];
  /* Departments offered in Team Management. Add the company's departments here, one per item.
     Departments already given to a member are offered too, and an admin can add a new one from the list. */
  var DEPARTMENTS = ['Core Team', 'Operation Team', 'Advisory Team'];
  // Positions suggested when typing (any other title can still be typed)
  var POSITIONS = ['CEO', 'CFO', 'CTO', 'CDO', 'CMO', 'Operation', 'Advisor'];
  // Who can do what. These match the Firestore Security Rules — the rules are what actually protect the data.
  // Order of each array: [admin, exec, finance, member]
  var DEFAULT_PERMS = {
    'attendance.own': [1, 1, 1, 1], 'attendance.team.view': [1, 1, 0, 0], 'attendance.export': [1, 1, 0, 0],
    'finance.view': [1, 1, 1, 1], 'finance.records.manage': [1, 0, 1, 0],
    'profile.own.edit': [1, 1, 1, 1], 'profile.publish': [1, 1, 1, 1], 'cv.share': [1, 1, 1, 1],
    'announcements.post': [1, 1, 0, 0], 'users.manage': [1, 0, 0, 0], 'roles.manage': [1, 0, 0, 0], 'audit.view': [1, 0, 0, 0]
  };
  function perms() { return DEFAULT_PERMS; }

  /* ------------------------------------------------------------------ session (copy of the Firebase profile, see portal-auth.js) */
  var SESSION_MINUTES = 30;
  function session() {
    var s = sess('ruby.session');
    if (!s) return null;
    if (Date.now() - s.last > SESSION_MINUTES * 60000) { sess('ruby.session', null); return null; }
    s.last = Date.now(); sess('ruby.session', s);
    return s;
  }
  function role() { var s = session(); return (s && s.role) || 'member'; }
  function can(permission) {
    var p = perms()[permission];
    return !!(p && p[ROLE_KEYS.indexOf(role())]);
  }
  function setRole(r) { var s = session(); if (s) { s.role = r; sess('ruby.session', s); } }

  /* ------------------------------------------------------------------ audit log (Firestore: audit) */
  function audit(what, area) {
    if (window.RubyAuth && window.RubyAuth.log) window.RubyAuth.log(what, area).catch(function (e) { if (window.console) console.warn('[Rubytious] audit:', e && e.code, e); });
  }

  /* ------------------------------------------------------------------ sidebar */
  var I = {
    dash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="8" rx="2"/><rect x="13.5" y="3.5" width="7" height="5" rx="2"/><rect x="13.5" y="11.5" width="7" height="9" rx="2"/><rect x="3.5" y="14.5" width="7" height="6" rx="2"/></svg>',
    clock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    chart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/></svg>',
    user: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    doc: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M10 12h5M10 16h5"/></svg>',
    case: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="6.5" width="17" height="13" rx="2.5"/><path d="M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5"/></svg>',
    award: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5.5"/><path d="M9 14l-1.5 7L12 19l4.5 2L15 14"/></svg>',
    team: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="3.2"/><circle cx="17" cy="10" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 18.5a4 4 0 0 1 6.5-3"/></svg>',
    cal: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    cash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.5"/></svg>',
    shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    gear: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
    sliders: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
    out: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h4.5a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h10"/></svg>',
    menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    lock: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>'
  };

  function unreadCount() { var n = sess('ruby.unread'); return typeof n === 'number' ? n : 0; }

  function renderSidebar() {
    var el = $('#portal-sidebar');
    if (!el) return;
    var active = el.getAttribute('data-active');
    function link(id, href, icon, label, extra) {
      var on = id === active;
      return '<a href="' + href + '" class="side-link' + (on ? ' is-active' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + I[icon] + '<span>' + label + '</span>' + (extra || '') + '</a>';
    }
    var n = unreadCount();
    var html =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 8px 12px">' +
        '<a href="dashboard.html" aria-label="Rubytious Team Portal — dashboard" style="display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink)">' +
          '<img class="logo-blend" src="../assets/img/rubytious-mark.png?v=20261210f" alt="" width="40" height="40">' +
          '<span style="display:flex;flex-direction:column;line-height:1.15"><span style="font-family:var(--f-head);font-weight:800;font-size:15px">Rubytious</span><span style="font-size:12px;color:var(--ink-2);font-weight:550">Team Portal</span></span>' +
        '</a>' +
        '<button type="button" class="icon-btn side-toggle" aria-label="Toggle menu" aria-expanded="true" style="width:40px;height:40px">' + I.menu + '</button>' +
      '</div>' +
      userChip(active === 'profile') +
      '<nav aria-label="Portal" style="display:flex;flex-direction:column;gap:2px">' +
        '<p class="side-group">Overview</p>' + link('dashboard', 'dashboard.html', 'dash', 'Dashboard') +
        link('org', 'org.html', 'team', 'Organization chart') +
        '<p class="side-group">Workspace</p>' + link('attendance', 'attendance.html', 'clock', 'Attendance') +
        link('finance', 'finance.html', 'chart', 'Company Finance') +
        '<p class="side-group">My professional profile</p>' +
        link('resume', 'resume.html', 'doc', 'CV / Resume Builder') +
        link('portfolio', 'portfolio.html', 'case', 'My business card') +
        link('certs', 'works.html', 'award', 'Certificates &amp; Achievements') +
        link('shared', 'shared-cv.html', 'team', 'CVs shared with me') +
        (role() === 'admin' ?
          '<p class="side-group">Administration</p>' +
          link('team', 'admin.html#members', 'team', 'Team Management') +
          link('attAdmin', 'attendance.html#team', 'cal', 'Attendance Management') +
          link('system', 'admin.html#audit', 'gear', 'Audit log') : '') +
        '<p class="side-group">Account</p>' +
        link('notifications', 'dashboard.html#notifications', 'bell', 'Notifications', n ? '<span class="badge b-ruby" style="margin-left:auto;height:20px;font-size:11px;padding:0 7px">' + n + '</span>' : '') +
        link('profile', 'profile.html', 'user', 'My profile') +
        '<a href="login.html" class="side-link" data-logout>' + I.out + '<span>Log out</span></a>' +
        (window.RubyPrefs ? RubyPrefs.controlsHTML() : '') +
      '</nav>';
    el.className = 'sidebar';
    el.innerHTML = html;
    paintIdWarning();
    renderMobileNav(active, n);
    var t = $('.side-toggle', el);
    if (window.matchMedia('(max-width: 899px)').matches) { el.classList.add('collapsed'); t.setAttribute('aria-expanded', 'false'); }
    t.addEventListener('click', function () {
      var collapsed = el.classList.toggle('collapsed');
      t.setAttribute('aria-expanded', String(!collapsed));
    });
    $('[data-logout]', el).addEventListener('click', function (e) {
      e.preventDefault();
      sess('ruby.session', null);
      var go = function () { location.href = 'login.html'; };
      if (window.RubyAuth) window.RubyAuth.signOut().then(go, go); else go();
    });
  }

  /* ------------------------------------------------------------------ phone navigation
     Phones (< 900 px) get a slim top bar and a bottom tab bar; everything else lives in "More". */
  var TITLES = { dashboard: 'Dashboard', org: 'Organization chart', attendance: 'Attendance', finance: 'Company Finance', resume: 'CV / Resume Builder',
    portfolio: 'My business card', certs: 'Certificates & Achievements', shared: 'CVs shared with me', team: 'Team Management', attAdmin: 'Attendance',
    system: 'Team Management', profile: 'My profile', notifications: 'Notifications' };
  function renderMobileNav(active, unread) {
    var s0 = session() || {};
    var tabs = [['dashboard', 'dashboard.html', 'dash', 'Home'], ['attendance', 'attendance.html', 'clock', 'Attendance'],
      ['resume', 'resume.html', 'doc', 'CV'], ['finance', 'finance.html', 'chart', 'Finance']];
    var inTabs = tabs.some(function (t) { return t[0] === active; });
    var top = $('#m-top'), nav = $('#m-nav'), sheet = $('#m-sheet');
    if (!top) {
      top = document.createElement('header'); top.id = 'm-top'; top.className = 'm-top';
      nav = document.createElement('nav'); nav.id = 'm-nav'; nav.className = 'm-nav'; nav.setAttribute('aria-label', 'Portal');
      sheet = document.createElement('div'); sheet.id = 'm-sheet'; sheet.className = 'm-sheet'; sheet.hidden = true;
      document.body.insertBefore(top, document.body.firstChild);
      document.body.appendChild(nav); document.body.appendChild(sheet);
      nav.addEventListener('click', function (e) {
        if (e.target.closest('[data-more]')) { e.preventDefault(); toggleSheet(); }
      });
      sheet.addEventListener('click', function (e) {
        if (e.target === sheet || e.target.closest('[data-close-sheet]')) toggleSheet(false);
        var lo = e.target.closest('[data-logout]');
        if (lo) {
          e.preventDefault(); sess('ruby.session', null);
          var go = function () { location.href = 'login.html'; };
          if (window.RubyAuth) window.RubyAuth.signOut().then(go, go); else go();
        }
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) toggleSheet(false); });
    }
    top.innerHTML =
      '<a href="dashboard.html" class="m-brand" aria-label="Rubytious Team Portal — dashboard"><img class="logo-blend" src="../assets/img/rubytious-mark.png?v=20261210f" alt="" width="34" height="34"></a>' +
      '<p class="m-title">' + esc(RubyPrefs.t(TITLES[active] || 'Team Portal')) + '</p>' +
      '<a href="dashboard.html#notifications" class="m-icon" aria-label="Notifications">' + I.bell + (unread ? '<span class="m-dot">' + unread + '</span>' : '') + '</a>' +
      '<a href="profile.html" class="m-me" aria-label="My profile">' + avatarHTML(s0.name, s0.photo) + '</a>';
    nav.innerHTML = tabs.map(function (t) {
      var on = t[0] === active;
      return '<a href="' + t[1] + '" class="m-tab' + (on ? ' on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + I[t[2]] + '<span>' + esc(RubyPrefs.t(t[3])) + '</span></a>';
    }).join('') +
      '<a href="#" class="m-tab' + (!inTabs ? ' on' : '') + '" data-more aria-haspopup="dialog" aria-expanded="false">' + I.menu + '<span>' + esc(RubyPrefs.t('More')) + '</span></a>';
    function item(id, href, icon, label, extra) {
      var on = id === active;
      return '<a href="' + href + '" class="m-item' + (on ? ' on' : '') + '">' + I[icon] + '<span>' + esc(RubyPrefs.t(label)) + '</span>' + (extra || '') + '</a>';
    }
    sheet.innerHTML = '<div class="m-panel" role="dialog" aria-modal="true" aria-label="' + esc(RubyPrefs.t('Menu')) + '">' +
      '<span class="m-grab" aria-hidden="true"></span>' +
      '<a href="profile.html" class="m-user">' + avatarHTML(s0.name, s0.photo) + '<span><strong data-no-i18n>' + esc(s0.name || '') + '</strong><small data-no-i18n>' + esc(s0.position || s0.email || '') + '</small></span></a>' +
      '<p class="m-group">' + esc(RubyPrefs.t('Overview')) + '</p><div class="m-grid">' +
        item('org', 'org.html', 'team', 'Organization chart') + item('notifications', 'dashboard.html#notifications', 'bell', 'Notifications', unread ? '<b class="m-badge">' + unread + '</b>' : '') + '</div>' +
      '<p class="m-group">' + esc(RubyPrefs.t('My professional profile')) + '</p><div class="m-grid">' +
        item('portfolio', 'portfolio.html', 'case', 'My business card') + item('certs', 'works.html', 'award', 'Certificates & Achievements') +
        item('shared', 'shared-cv.html', 'team', 'CVs shared with me') + item('profile', 'profile.html', 'user', 'My profile') + '</div>' +
      (role() === 'admin' ? '<p class="m-group">' + esc(RubyPrefs.t('Administration')) + '</p><div class="m-grid">' +
        item('team', 'admin.html#members', 'team', 'Team Management') + item('attAdmin', 'attendance.html#team', 'cal', 'Attendance Management') +
        item('system', 'admin.html#audit', 'gear', 'Audit log') + '</div>' : '') +
      '<div class="m-foot">' + (window.RubyPrefs ? RubyPrefs.controlsHTML() : '') +
        '<a href="login.html" class="btn btn-ghost btn-sm" data-logout>' + I.out + esc(RubyPrefs.t('Log out')) + '</a></div>' +
      '<button type="button" class="m-close" data-close-sheet aria-label="' + esc(RubyPrefs.t('Close')) + '">' + esc(RubyPrefs.t('Close')) + '</button>' +
    '</div>';
    if (window.RubyPrefs && RubyPrefs.paintControls) RubyPrefs.paintControls();
  }
  function toggleSheet(force) {
    var sheet = $('#m-sheet'), more = $('#m-nav [data-more]'); if (!sheet) return;
    var open = force === undefined ? sheet.hidden : force;
    sheet.hidden = !open; document.documentElement.classList.toggle('m-lock', open);
    if (more) more.setAttribute('aria-expanded', String(open));
    if (open) { var f = $('.m-panel a', sheet); if (f) f.focus(); } else if (more) more.focus();
  }

  /* Warn when the member's team_members document is not stored under their UID. */
  function paintIdWarning() {
    var s0 = session() || {}, main = $('main.content'), box = $('#id-warn');
    if (!main) return;
    if (!s0.idMismatch) { if (box) box.remove(); return; }
    if (box) return;
    box = document.createElement('div');
    box.id = 'id-warn'; box.className = 'alert alert-err id-warn'; box.setAttribute('role', 'alert');
    box.innerHTML = '<strong>' + esc(RubyPrefs.t('Your profile is saved under the wrong document ID.')) + '</strong> ' +
      esc(RubyPrefs.t('Check-in, finance, announcements and team management will be refused until it is fixed. In Firebase, create a new document in team_members with this Document ID, copy every field into it, then delete the old document:')) +
      '<span class="id-row"><code data-no-i18n>' + esc(s0.uid || '') + '</code><button type="button" class="btn btn-ghost btn-sm" id="id-copy">' + esc(RubyPrefs.t('Copy UID')) + '</button></span>';
    main.insertBefore(box, main.firstChild);
    $('#id-copy').addEventListener('click', function () {
      var b = this; (navigator.clipboard ? navigator.clipboard.writeText(s0.uid) : Promise.reject()).then(function () { b.textContent = RubyPrefs.t('Copied'); }, function () { prompt('UID', s0.uid); });
    });
  }
  function TH() { return window.RubyPrefs && RubyPrefs.lang() === 'th'; }
  function initials(name) {
    return String(name || '?').trim().split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
  }
  /* Avatar: the member's photo if they uploaded one, otherwise their initials. */
  function avatarHTML(name, photo, cls, style) {
    var ok = typeof photo === 'string' && (photo.indexOf('data:image/') === 0 || /^\.\.\/assets\/img\/[\w\/.-]+(\?v=\w+)?$/.test(photo));
    return '<span class="avatar' + (cls ? ' ' + cls : '') + (ok ? ' has-photo' : '') + '" aria-hidden="true"' +
      ' style="' + (style || '') + (ok ? ';background-image:url(' + photo + ')' : '') + '">' + (ok ? '' : esc(initials(name))) + '</span>';
  }
  function userChip(on) {
    var s = session() || {};
    return '<a href="profile.html" class="user-chip' + (on ? ' is-active' : '') + '" aria-label="My profile"' + (on ? ' aria-current="page"' : '') + '>' +
      avatarHTML(s.name, s.photo) +
      '<span class="uc-txt" data-no-i18n><strong>' + esc(s.name || '') + '</strong><span>' + esc(s.position || s.email || '') + '</span></span>' +
    '</a>';
  }

  /* ------------------------------------------------------------------ role preview switch */
  function initRoleSwitch(onChange) {
    var sel = $('[data-role-switch]');
    if (!sel) return;
    sel.value = role();
    sel.addEventListener('change', function () {
      setRole(sel.value);
      renderSidebar();
      onChange && onChange();
    });
  }

  function deny(container, permission) {
    container.innerHTML =
      '<section class="panel denied" role="alert">' +
        '<div class="lock" aria-hidden="true">' + I.lock + '</div>' +
        '<h2 class="h3">You don’t have access to this area</h2>' +
        '<p class="small" style="max-width:460px">Your role (' + esc(ROLES[role()]) + ') does not include <span class="mono">' + esc(permission) + '</span>. In production the server refuses the request, so this data is never sent to your browser.</p>' +
        '<a href="dashboard.html" class="btn btn-ghost btn-sm">Back to dashboard</a>' +
      '</section>';
  }

  /* ================================================================== LOGIN */
  var LOGIN_ERR = {
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/user-not-found': 'Email or password is incorrect.',
    'auth/invalid-email': 'Enter a valid work email.',
    'auth/user-disabled': 'This account has been disabled. Contact an administrator.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/operation-not-allowed': 'Email/Password sign-in is not turned on in Firebase Authentication yet.',
    'auth/configuration-not-found': 'Email/Password sign-in is not turned on in Firebase Authentication yet.',
    'permission-denied': 'Signed in, but Firestore rules do not allow reading your profile.',
    'ruby/no-profile': 'Signed in, but there is no team_members profile with this email.',
    'ruby/inactive': 'Your account is waiting for administrator approval.',
    'ruby/no-firebase': 'Could not load Firebase. Check your internet connection and reload the page.',
    other: 'Sign-in failed. Please try again.'
  };
  function initLogin() {
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var views = { login: $('#view-login'), forgot: $('#view-forgot'), sent: $('#view-sent') };
    function show(v) { Object.keys(views).forEach(function (k) { views[k].hidden = k !== v; }); var h = $('h2', views[v]); if (h) h.focus(); }
    function fieldErr(input, msg) {
      var out = document.getElementById(input.getAttribute('aria-describedby'));
      input.classList.toggle('is-error', !!msg);
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      out.textContent = msg || ''; out.hidden = !msg;
    }

    var form = $('#login-form');
    var email = $('#l-email'), pw = $('#l-pw');
    $('#pw-toggle').addEventListener('click', function () {
      var showing = pw.type === 'text';
      pw.type = showing ? 'password' : 'text';
      this.textContent = showing ? 'Show' : 'Hide';
      this.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = false;
      if (!EMAIL.test(email.value.trim())) { fieldErr(email, 'Enter a valid work email.'); bad = true; } else fieldErr(email);
      if (pw.value.length < 6) { fieldErr(pw, 'Password must be at least 6 characters.'); bad = true; } else fieldErr(pw);
      if (bad) { (email.getAttribute('aria-invalid') ? email : pw).focus(); return; }
      var btn = $('[type=submit]', form);
      var alertBox = $('#login-alert');
      alertBox.hidden = true;
      if (!window.RubyAuth) { alertBox.textContent = LOGIN_ERR['ruby/no-firebase']; alertBox.hidden = false; return; }
      btn.disabled = true; btn.textContent = 'Signing in…';
      window.RubyAuth.signIn(email.value.trim(), pw.value).then(function () {
        location.href = 'dashboard.html';
      }, function (err) {
        btn.disabled = false; btn.textContent = 'Sign in';
        alertBox.textContent = LOGIN_ERR[err && err.code] || LOGIN_ERR.other;
        alertBox.hidden = false;
        if (window.console) console.warn('[Rubytious] sign-in failed:', err && err.code, err);
        pw.focus();
      });
    });
    $('#go-forgot').addEventListener('click', function () { $('#f-email').value = email.value; show('forgot'); });
    $$('[data-go-login]').forEach(function (b) { b.addEventListener('click', function () { show('login'); }); });
    $('#forgot-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = $('#f-email');
      if (!EMAIL.test(f.value.trim())) { fieldErr(f, 'Enter a valid work email.'); f.focus(); return; }
      fieldErr(f);
      // Always show the same message, whether or not the email has an account.
      var done = function () { $('#sent-email').textContent = f.value.trim(); show('sent'); };
      if (window.RubyAuth) window.RubyAuth.resetPassword(f.value.trim()).then(done, done); else done();
    });
    if (/expired/.test(location.search)) { var a = $('#login-alert'); a.textContent = 'Your session expired. Please sign in again.'; a.hidden = false; }
  }

  /* ================================================================== SIGN UP */
  var SIGNUP_ERR = {
    'auth/email-already-in-use': 'This email already has an account. Sign in, or use “Forgot password?” on the sign-in page.',
    'auth/invalid-email': 'Enter a valid email.',
    'auth/weak-password': 'Password is too weak. Use at least 8 characters with letters and numbers.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/operation-not-allowed': 'Email/Password sign-in is not turned on in Firebase Authentication yet.',
    'auth/configuration-not-found': 'Email/Password sign-in is not turned on in Firebase Authentication yet.',
    'permission-denied': 'Your account was created, but Firestore rules blocked saving your profile. Ask an administrator to check the rules.',
    'ruby/no-firebase': 'Could not load Firebase. Check your internet connection and reload the page.',
    other: 'Sign-up failed. Please try again.'
  };
  function initSignup() {
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var form = $('#signup-form'), alertBox = $('#signup-alert');
    var name = $('#s-name'), nick = $('#s-nick'), phone = $('#s-phone'), email = $('#s-email'), pw = $('#s-pw'), pw2 = $('#s-pw2');
    function fieldErr(input, msg) {
      var out = document.getElementById(input.getAttribute('aria-describedby'));
      input.classList.toggle('is-error', !!msg);
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      if (out) { out.textContent = msg || ''; out.hidden = !msg; }
      return !!msg;
    }
    function showView(id) {
      ['#view-signup', '#view-pending', '#view-ready'].forEach(function (v) { $(v).hidden = v !== id; });
      var h = $('h2', $(id)); if (h) h.focus();
    }
    $('#s-pw-toggle').addEventListener('click', function () {
      var showing = pw.type === 'text';
      pw.type = pw2.type = showing ? 'password' : 'text';
      this.textContent = showing ? 'Show' : 'Hide';
      this.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      alertBox.hidden = true;
      var bad = [
        fieldErr(name, name.value.trim().length < 2 ? 'Enter your full name.' : ''),
        fieldErr(phone, phone.value.trim() && !/^[+0-9 ()-]{6,20}$/.test(phone.value.trim()) ? 'Phone number can only contain digits, spaces, +, - and brackets.' : ''),
        fieldErr(email, !EMAIL.test(email.value.trim()) ? 'Enter a valid email.' : ''),
        fieldErr(pw, (pw.value.length < 8 || !/[A-Za-z]/.test(pw.value) || !/[0-9]/.test(pw.value)) ? 'Use at least 8 characters with letters and numbers.' : ''),
        fieldErr(pw2, pw2.value !== pw.value ? 'Passwords do not match.' : '')
      ];
      var first = [name, phone, email, pw, pw2][bad.indexOf(true)];
      if (first) { first.focus(); return; }
      if (!window.RubyAuth) { alertBox.textContent = SIGNUP_ERR['ruby/no-firebase']; alertBox.hidden = false; return; }
      var btn = $('[type=submit]', form);
      btn.disabled = true; btn.textContent = 'Creating account…';
      window.RubyAuth.signUp({ email: email.value.trim(), password: pw.value, name: name.value.trim(), nickname: nick.value.trim(), phone: phone.value.trim() }).then(function (res) {
        $('#pending-email').textContent = email.value.trim();
        showView(res.status === 'ready' ? '#view-ready' : '#view-pending');
      }, function (err) {
        btn.disabled = false; btn.textContent = 'Create account';
        alertBox.textContent = SIGNUP_ERR[err && err.code] || SIGNUP_ERR.other;
        alertBox.hidden = false;
        if (window.console) console.warn('[Rubytious] sign-up failed:', err && err.code, err);
        alertBox.scrollIntoView({ block: 'center' });
      });
    });
  }

  /* ================================================================== DASHBOARD */

  /* Attendance lives in Firestore (attendance/{uid}_{date}); see RubyAuth in portal-auth.js. */
  var ATT = { rec: null, loaded: false, busy: false };
  var ATT_ERR = {
    'permission-denied': 'The database refused this. You may already have checked in today, or the rules need checking.',
    'not-found': 'You have not checked in today.',
    unavailable: 'No connection. Check your internet and try again.',
    'ruby/no-firebase': 'Could not load Firebase. Reload the page.',
    other: 'Something went wrong. Please try again.'
  };
  function attToday() { return ATT.rec || {}; }
  function attLoad() {
    if (!window.RubyAuth || !window.RubyAuth.attToday) return Promise.reject({ code: 'ruby/no-firebase' });
    return window.RubyAuth.attToday().then(function (r) { ATT.rec = r; ATT.loaded = true; return r; });
  }
  function attAction(kind) {
    ATT.busy = true;
    var fn = kind === 'in' ? window.RubyAuth.checkIn : window.RubyAuth.checkOut;
    return fn.call(window.RubyAuth).then(function (r) { ATT.rec = r; ATT.busy = false; return r; }, function (e) { ATT.busy = false; throw e; });
  }
  function attErr(e) { if (window.console) console.warn('[Rubytious] attendance:', e && e.code, e); return ATT_ERR[e && e.code] || ATT_ERR.other; }

  function initDashboard() {
    var s = session();
    var initials = s.name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
    $$('[data-initials]').forEach(function (e) {
      if (s.photo) { e.textContent = ''; e.classList.add('has-photo'); e.style.backgroundImage = 'url(' + s.photo + ')'; } else e.textContent = initials;
    });
    $('#user-name').textContent = s.name;
    var dep = $('#user-dept');
    if (dep) { dep.textContent = s.department || ''; dep.hidden = !s.department; }
    var now = new Date(), h = now.getHours();
    $('#today').textContent = now.toLocaleDateString(RubyPrefs.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('#greeting').textContent = h < 12 ? 'Good morning' : (h < 18 ? 'Good afternoon' : 'Good evening');

    function paintRole() {
      $('#role-name').textContent = ROLES[role()];
      $('#qa-finance').hidden = !can('finance.view');
    }

    /* attendance card */
    function paintAtt() {
      var r = attToday();
      var status = !r.in ? 'none' : (r.out ? 'out' : 'working');
      var map = { none: ['Not checked in', 'badge b-mute'], working: ['Working', 'badge b-ok'], out: ['Checked out', 'badge b-info'] };
      var st = $('#att-status'); st.textContent = map[status][0]; st.className = map[status][1];
      $('#att-in').textContent = hm(r.in);
      $('#att-out').textContent = hm(r.out);
      var mins = r.in ? Math.max(0, Math.round(((r.out || Date.now()) - r.in) / 60000)) : 0;
      $('#att-worked').textContent = dur(mins);
      $('#btn-in').disabled = ATT.busy || !ATT.loaded || status !== 'none';
      $('#btn-out').disabled = ATT.busy || !ATT.loaded || status !== 'working';
      if (!ATT.loaded) { $('#att-hint').textContent = 'Loading…'; return; }
      $('#att-hint').textContent = status === 'none' ? 'Check-in records the server time with your account. One check-in per day.'
        : status === 'working' ? 'You are checked in. Check out when your day ends.'
        : 'Day complete. Duplicate check-ins are blocked — ask an admin to correct a record.';
    }
    function act(kind) {
      paintAtt();
      attAction(kind).then(function () { paintAtt(); paintNotes(); }, function (e) { paintAtt(); $('#att-hint').textContent = attErr(e); });
      paintAtt();
    }
    $('#btn-in').addEventListener('click', function () { if (!attToday().in) act('in'); });
    $('#btn-out').addEventListener('click', function () { var r = attToday(); if (r.in && !r.out) act('out'); });
    attLoad().then(function () { paintAtt(); paintNotes(); }, function (e) { ATT.loaded = false; $('#att-hint').textContent = attErr(e); });
    setInterval(paintAtt, 30000);

    /* ---------- profile completion (from the CV in Firestore) ---------- */
    var cvPct = null;
    function paintCompletion(cv) {
      var checks = [
        ['Full name', !!(cv && cv.p && cv.p.name)], ['Professional headline', !!(cv && cv.p && cv.p.headline)],
        ['Professional summary', !!(cv && cv.p && cv.p.summary)], ['Work experience', !!(cv && cv.exp && cv.exp.length)],
        ['Education', !!(cv && cv.edu && cv.edu.length)], ['Skills', !!(cv && cv.skills && cv.skills.length)]
      ];
      var done = checks.filter(function (c) { return c[1]; }).length;
      cvPct = Math.round(done / checks.length * 100);
      var arc = (cvPct / 100 * 97.4).toFixed(1);
      $('#pc-arc').setAttribute('stroke-dasharray', arc + ' 97.4');
      $('#pc-num').textContent = cvPct + '%';
      $('#pc-ring').setAttribute('aria-label', 'Profile ' + cvPct + '% complete');
      var missing = checks.filter(function (c) { return !c[1]; }).map(function (c) { return RubyPrefs.t(c[0]); });
      $('#pc-text').textContent = missing.length ? (TH() ? 'ยังขาด: ' : 'Still missing: ') + missing.join(', ') : (TH() ? 'CV ของคุณครบแล้ว' : 'Your CV has every main section.');
      paintNotes();
    }

    /* ---------- notifications: reminders + announcements (Firestore) ---------- */
    var colors = { warn: 'var(--warn)', ruby: 'var(--ruby-text)', info: 'var(--info)', mute: 'var(--ink-3)' };
    var posts = [], postsLoaded = false;
    var readKey = 'ruby.read.' + (s.uid || 'local'), readIds = store(readKey) || [], readTimer = null;
    function readSet() { return readIds.slice(); }
    function setRead(ids) {
      readIds = ids.filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(-200);
      store(readKey, readIds);
      clearTimeout(readTimer);
      readTimer = setTimeout(function () {
        if (window.RubyAuth && window.RubyAuth.saveUserState) window.RubyAuth.saveUserState({ readIds: readIds }).catch(function (e) { if (window.console) console.warn('[Rubytious] read state:', e && e.code, e); });
      }, 600);
    }
    if (window.RubyAuth && window.RubyAuth.userState) {
      window.RubyAuth.userState().then(function (st) {
        var cloud = Array.isArray(st.readIds) ? st.readIds : [];
        var merged = cloud.concat(readIds).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(-200);
        var changed = merged.length !== cloud.length;
        readIds = merged; store(readKey, readIds); paintNotes();
        if (changed) setRead(readIds);
      }, function () {});
    }
    function notes() {
      var list = [], att = attToday();
      if (ATT.loaded && !att.in) list.push({ id: 'r-att-' + todayKey(), title: 'Attendance reminder', body: 'You have not checked in today.', tag: 'Attendance', kind: 'warn' });
      if (cvPct !== null && cvPct < 100) list.push({ id: 'r-cv-' + cvPct, title: 'Complete your professional profile', body: 'Your CV is ' + cvPct + '% complete.', tag: 'Profile', kind: 'info', link: 'resume.html' });
      posts.forEach(function (p) { list.push({ id: 'a-' + p.id, postId: p.id, title: p.title, body: p.body, tag: p.tag || 'Announcement', kind: 'ruby', by: p.byName, at: p.createdAt, mine: p.by === s.uid }); });
      var read = readSet();
      list.forEach(function (n) { n.read = read.indexOf(n.id) > -1; });
      return list;
    }
    function paintNotes() {
      var list = notes();
      var unread = list.filter(function (n) { return !n.read; }).length;
      sess('ruby.unread', unread);
      $('#unread-count').textContent = TH() ? 'ยังไม่อ่าน ' + unread : unread + ' unread';
      $('#bell-dot').hidden = !unread;
      $('#bell').setAttribute('aria-label', 'Notifications, ' + unread + ' unread');
      var canDel = role() === 'admin';
      $('#note-list').innerHTML = list.map(function (n) {
        var meta = n.by ? '<p class="micro" style="margin:2px 0 0" data-no-i18n>' + esc(n.by) + (n.at ? ' · ' + esc(n.at.toLocaleDateString(RubyPrefs.locale(), { day: 'numeric', month: 'short' })) + ' ' + hm(n.at.getTime()) : '') + '</p>' : '';
        var title = n.postId ? '<span data-no-i18n>' + esc(n.title) + '</span>' : esc(RubyPrefs.t(n.title));
        var body = n.postId ? '<span data-no-i18n>' + esc(n.body) + '</span>' : esc(TH() && n.id.indexOf('r-cv') === 0 ? 'CV ของคุณครบ ' + cvPct + '%' : RubyPrefs.t(n.body));
        return '<div class="ntf' + (n.read ? ' is-read' : '') + '" style="--nc:' + colors[n.kind] + '">' +
          '<span class="dot" style="background:' + (n.read ? 'transparent' : colors[n.kind]) + '" aria-hidden="true"></span>' +
          '<div class="ntf-main">' +
            '<div class="ntf-top"><p class="ntf-t" style="font-weight:' + (n.read ? 500 : 700) + '">' + (n.read ? '' : '<span class="sr-only">Unread: </span>') + title + '</p><span class="badge b-' + n.kind + '">' + esc(n.tag) + '</span></div>' +
            '<p class="small ntf-b" style="white-space:pre-line">' + body + '</p>' + meta +
            '<div class="ntf-act">' +
              (n.link ? '<a class="btn btn-ghost btn-sm" href="' + n.link + '">Open</a>' : '') +
              '<button type="button" class="btn btn-ghost btn-sm" data-note="' + esc(n.id) + '">' + (n.read ? 'Mark unread' : 'Mark read') + '</button>' +
              (n.postId && (canDel || (n.mine && can('announcements.post'))) ? '<button type="button" class="btn btn-ghost btn-sm ntf-del" data-del-post="' + esc(n.postId) + '">Delete</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') || '<p class="small" style="padding:12px 0;margin:0">' + (postsLoaded ? 'No notifications.' : 'Loading…') + '</p>';
      renderSidebar();
    }
    $('#note-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-note]');
      if (b) {
        var id = b.getAttribute('data-note'), read = readSet(), i = read.indexOf(id);
        if (i > -1) read.splice(i, 1); else read.push(id);
        setRead(read); paintNotes(); return;
      }
      var d = e.target.closest('[data-del-post]');
      if (d && confirm(TH() ? 'ลบประกาศนี้?' : 'Delete this announcement?')) {
        var pid = d.getAttribute('data-del-post');
        window.RubyAuth.unannounce(pid).then(function () { audit('deleted an announcement', 'Announcements'); loadPosts(); }, function (err) { alert(RubyPrefs.t('Could not delete. Please try again.')); if (window.console) console.warn(err); });
      }
    });
    $('#mark-all').addEventListener('click', function () {
      setRead(readSet().concat(notes().map(function (n) { return n.id; }))); paintNotes();
    });
    function loadPosts() {
      if (!window.RubyAuth || !window.RubyAuth.announcements) { postsLoaded = true; paintNotes(); return; }
      window.RubyAuth.announcements().then(function (list) { posts = list; postsLoaded = true; paintNotes(); }, function (e) {
        postsLoaded = true; paintNotes(); if (window.console) console.warn('[Rubytious] announcements:', e && e.code, e);
      });
    }

    /* ---------- post an announcement (admin / executive) ---------- */
    var postForm = $('#post-form');
    postForm.hidden = !can('announcements.post');
    var postH = $('h3', postForm);
    if (postH) {
      postH.setAttribute('role', 'button'); postH.setAttribute('tabindex', '0'); postH.setAttribute('aria-expanded', 'false');
      var togglePost = function () { var o = postForm.classList.toggle('open'); postH.setAttribute('aria-expanded', String(o)); if (o) { var t0 = $('#post-title'); if (t0) t0.focus(); } };
      postH.addEventListener('click', togglePost);
      postH.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePost(); } });
    }
    function tick() { var c = $('#att-clock'); if (c) c.textContent = hm(Date.now()); }
    tick(); setInterval(tick, 15000);
    postForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = $('#post-title'), b = $('#post-body'), msg = $('#post-msg');
      if (!t.value.trim() || !b.value.trim()) { msg.textContent = RubyPrefs.t('Add a title and a message.'); msg.className = 'pf-msg err'; return; }
      var btn = $('[type=submit]', postForm); btn.disabled = true; msg.textContent = '';
      window.RubyAuth.announce(t.value, b.value, $('#post-tag').value).then(function () {
        audit('posted announcement “' + t.value.trim() + '”', 'Announcements');
        postForm.reset(); btn.disabled = false; msg.textContent = RubyPrefs.t('Posted'); msg.className = 'pf-msg ok'; loadPosts();
      }, function (err) {
        btn.disabled = false; msg.textContent = RubyPrefs.t('Could not post. Only administrators and executives can post announcements.'); msg.className = 'pf-msg err';
        if (window.console) console.warn('[Rubytious] announce:', err && err.code, err);
      });
    });

    paintRole(); paintAtt(); paintNotes(); loadPosts();
    if (window.RubyAuth && window.RubyAuth.cvLoad) window.RubyAuth.cvLoad().then(function (r) { paintCompletion(r.cv); }, function () { paintCompletion(null); });
    else paintCompletion(null);
  }

  /* ================================================================== ATTENDANCE */
  var STATUS = { working: ['Working', 'b-ok'], out: ['Checked out', 'b-info'], none: ['Not checked in', 'b-mute'], open: ['No check-out', 'b-warn'] };
  function recMins(r) { return r.in ? Math.max(0, Math.round(((r.out || (r.date === todayKey() ? Date.now() : r.in)) - r.in) / 60000)) : 0; }

  function initAttendance() {
    var view = new Date(); view.setDate(1);
    var mine = [];
    function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function dayLabel(key) { var p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(RubyPrefs.locale(), { weekday: 'short', day: 'numeric', month: 'short' }); }

    /* ---------- today (check-in / check-out on this page too) ---------- */
    function paintToday() {
      var r = attToday();
      var st = !r.in ? 'none' : (r.out ? 'out' : 'working');
      $('#today-status').innerHTML = '<span class="badge ' + STATUS[st][1] + '">' + STATUS[st][0] + '</span>';
      $('#today-times').textContent = (TH() ? 'เข้างาน ' : 'Check-in ') + hm(r.in) + ' · ' + (TH() ? 'ออกงาน ' : 'Check-out ') + hm(r.out);
      $('#a-in').disabled = ATT.busy || !ATT.loaded || st !== 'none';
      $('#a-out').disabled = ATT.busy || !ATT.loaded || st !== 'working';
    }
    function act(kind) {
      var msg = $('#a-msg'); msg.textContent = '';
      attAction(kind).then(function () { paintToday(); return loadMine(); }, function (e) { paintToday(); msg.textContent = attErr(e); });
      paintToday();
    }
    $('#a-in').addEventListener('click', function () { act('in'); });
    $('#a-out').addEventListener('click', function () { act('out'); });

    /* ---------- my month ---------- */
    function paintMine() {
      var y = view.getFullYear(), m = view.getMonth(), prefix = y + '-' + pad(m + 1) + '-';
      var month = mine.filter(function (r) { return r.date.indexOf(prefix) === 0; });
      var byDay = {}; month.forEach(function (r) { byDay[Number(r.date.slice(8))] = r; });
      $('#cal-title').textContent = view.toLocaleDateString(RubyPrefs.locale(), { month: 'long', year: 'numeric' });
      var first = (new Date(y, m, 1).getDay() + 6) % 7; // Monday-first
      var days = new Date(y, m + 1, 0).getDate();
      var cells = '', present = 0, total = 0;
      for (var i = 0; i < first; i++) cells += '<div class="d lvx"></div>';
      for (var d = 1; d <= days; d++) {
        var r = byDay[d], cls = 'lv0', lab = '';
        if (r && r.in) {
          var h = recMins(r) / 60; present++; total += h;
          cls = !r.out ? 'lvl' : (h < 7 ? 'lv1' : (h <= 8.5 ? 'lv2' : 'lv3'));
          lab = r.out ? h.toFixed(1) + 'h' : hm(r.in);
        }
        cells += '<div class="d ' + cls + '"><span>' + d + '</span><span style="font-size:10px;opacity:.85">' + lab + '</span></div>';
      }
      $('#cal').innerHTML = cells;
      $('#cal').setAttribute('aria-label', 'Attendance heat map: ' + present + ' days present');
      $('#stat-days').textContent = present;
      $('#stat-hours').textContent = dur(Math.round(total * 60));
      $('#stat-avg').textContent = present ? dur(Math.round(total * 60 / present)) : '—';
      $$('[data-month]').forEach(function (e) { e.textContent = view.toLocaleDateString(RubyPrefs.locale(), { month: 'long' }); });
      $('#log-body').innerHTML = month.map(function (r) {
        var st = r.out ? 'out' : (r.date === todayKey() ? 'working' : 'open');
        return '<tr><td>' + esc(dayLabel(r.date)) + '</td><td>' + hm(r.in) + '</td><td>' + hm(r.out) + '</td><td class="r">' + (r.out ? dur(recMins(r)) : '—') + '</td><td><span class="badge ' + STATUS[st][1] + '">' + STATUS[st][0] + '</span></td></tr>';
      }).join('') || '<tr><td colspan="5" class="small" style="text-align:center;padding:28px">No records this month.</td></tr>';
    }
    function loadMine() {
      return window.RubyAuth.attMine().then(function (list) { mine = list; paintMine(); }, function (e) {
        $('#log-body').innerHTML = '<tr><td colspan="5" class="small" style="text-align:center;padding:28px">' + esc(RubyPrefs.t(attErr(e))) + '</td></tr>';
      });
    }
    $('#prev-month').addEventListener('click', function () { view.setMonth(view.getMonth() - 1); paintMine(); });
    $('#next-month').addEventListener('click', function () { view.setMonth(view.getMonth() + 1); paintMine(); });

    /* ---------- team (admin / executive) ---------- */
    var teamRecs = [], people = [];
    function filtered() {
      var fm = $('#f-member').value, fd = $('#f-dept').value;
      return teamRecs.filter(function (r) { return (fm === 'all' || r.uid === fm) && (fd === 'all' || r.department === fd); });
    }
    function fillFilters() {
      var names = {}, depts = {};
      people.forEach(function (p) { names[p.uid] = p.name; });
      teamRecs.forEach(function (r) { names[r.uid] = names[r.uid] || r.name; if (r.department) depts[r.department] = 1; });
      var fm = $('#f-member'), fd = $('#f-dept'), vm = fm.value, vd = fd.value;
      fm.innerHTML = '<option value="all">' + esc(RubyPrefs.t('All members')) + '</option>' + Object.keys(names).sort(function (a, b) { return String(names[a]).localeCompare(String(names[b])); })
        .map(function (u) { return '<option value="' + esc(u) + '">' + esc(names[u]) + '</option>'; }).join('');
      fd.innerHTML = '<option value="all">' + esc(RubyPrefs.t('All departments')) + '</option>' + Object.keys(depts).sort().map(function (d) { return '<option value="' + esc(d) + '">' + esc(d) + '</option>'; }).join('');
      fm.value = names[vm] ? vm : 'all'; fd.value = depts[vd] ? vd : 'all';
    }
    function paintTeamTable() {
      var groups = {};
      filtered().forEach(function (r) {
        var g = groups[r.uid] || (groups[r.uid] = { name: r.name, dept: r.department, days: 0, done: 0, mins: 0, today: 'none' });
        if (r.in) { g.days++; if (r.out) { g.done++; g.mins += recMins(r); } }
        if (r.date === todayKey()) g.today = r.out ? 'out' : 'working';
      });
      var rows = Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
      $('#team-body').innerHTML = rows.map(function (t) {
        return '<tr><td><span style="display:flex;gap:10px;align-items:center"><span class="avatar" style="width:30px;height:30px;font-size:11px">' + esc(initials(t.name)) + '</span><span data-no-i18n>' + esc(t.name) + '</span></span></td><td data-no-i18n>' + esc(t.dept || '—') + '</td><td class="r">' + t.days + '</td><td class="r">' + dur(t.mins) + '</td><td class="r">' + (t.done ? dur(Math.round(t.mins / t.done)) : '—') + '</td><td><span class="badge ' + STATUS[t.today][1] + '">' + STATUS[t.today][0] + '</span></td></tr>';
      }).join('');
      $('#no-rows').hidden = rows.length > 0;
    }
    function loadTeam() {
      var from = $('#f-from').value, to = $('#f-to').value, box = $('#team-msg');
      if (!from || !to || from > to) { box.textContent = 'Choose a valid date range.'; box.hidden = false; return; }
      box.hidden = true; $('#team-body').innerHTML = '<tr><td colspan="6" class="small" style="text-align:center;padding:24px">Loading…</td></tr>';
      Promise.all([window.RubyAuth.attRange(from, to), window.RubyAuth.team().catch(function () { return []; })]).then(function (res) {
        teamRecs = res[0]; people = res[1]; fillFilters(); paintTeamTable();
      }, function (e) {
        $('#team-body').innerHTML = '';
        box.textContent = e && e.code === 'permission-denied' ? 'Only administrators and executives can see team attendance. Your role in team_members must be admin or exec.' : attErr(e);
        box.hidden = false;
      });
    }
    function paintTeam() {
      var box = $('#team-view');
      if (!can('attendance.team.view')) { deny(box, 'attendance.team.view'); return; }
      if (!box.dataset.ready) {
        box.innerHTML = $('#team-template').innerHTML; box.dataset.ready = '1';
        var now = new Date(); $('#f-from').value = ymd(new Date(now.getFullYear(), now.getMonth(), 1)); $('#f-to').value = ymd(now);
        bindTeam(); loadTeam();
      }
      $('#export-btn').hidden = !can('attendance.export');
    }
    function bindTeam() {
      ['#f-member', '#f-dept'].forEach(function (s) { $(s).addEventListener('change', paintTeamTable); });
      ['#f-from', '#f-to'].forEach(function (s) { $(s).addEventListener('change', loadTeam); });
      $('#export-btn').addEventListener('click', function () {
        var list = filtered().slice().sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : String(a.name).localeCompare(String(b.name))); });
        var rows = [['Date', 'Member', 'Department', 'Check-in', 'Check-out', 'Hours']].concat(list.map(function (r) {
          return [r.date, r.name, r.department, hm(r.in), hm(r.out), r.out ? (recMins(r) / 60).toFixed(2) : ''];
        }));
        var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
        var url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
        var a = document.createElement('a'); a.href = url; a.download = 'attendance-' + $('#f-from').value + '_to_' + $('#f-to').value + '.csv';
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        var ok = $('#export-ok'); ok.hidden = false; ok.textContent = (TH() ? 'ส่งออกแล้ว ' : 'Exported ') + (rows.length - 1) + (TH() ? ' แถว' : ' rows.');
      });
    }

    if (!can('attendance.team.view')) { var tt = $('#tab-team'); if (tt) tt.parentNode.removeChild(tt); }
    var tabs = $$('[role=tab]');
    function select(id) {
      if (id === 'team-view' && !can('attendance.team.view')) id = 'mine-view';
      tabs.forEach(function (t) {
        var on = t.getAttribute('aria-controls') === id;
        t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      });
      $('#mine-view').hidden = id !== 'mine-view';
      $('#team-view').hidden = id !== 'team-view';
      if (id === 'team-view') paintTeam();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t.getAttribute('aria-controls')); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); n.click(); }
      });
    });
    initRoleSwitch(function () { if (!$('#team-view').hidden) { delete $('#team-view').dataset.ready; paintTeam(); } });
    paintMine(); paintToday();
    if (!window.RubyAuth || !window.RubyAuth.attMine) { $('#a-msg').textContent = attErr({ code: 'ruby/no-firebase' }); }
    else {
      attLoad().then(paintToday, function (e) { $('#a-msg').textContent = attErr(e); });
      loadMine();
    }
    select(location.hash === '#team' ? 'team-view' : 'mine-view');
  }

  /* ================================================================== FINANCE (Firestore: finance) */
  function initFinance() {
    var main = $('#finance-main');
    var tpl = $('#finance-template').innerHTML;
    var filter = 'all', list = [];
    function money(n, short) {
      if (short) { var k = Math.abs(n) >= 1000000 ? (n / 1000000).toFixed(1) + 'M' : Math.abs(n) >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n)); return '฿' + k; }
      return '฿' + Number(n).toLocaleString(RubyPrefs.locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function monthKeys(n) {
      var out = [], d = new Date(); d.setDate(1);
      for (var i = n - 1; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(x.getFullYear() + '-' + pad(x.getMonth() + 1)); }
      return out;
    }
    function monLabel(key) { var p = key.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(RubyPrefs.locale(), { month: 'short' }); }

    function paintCharts() {
      var months = monthKeys(6), inc = {}, exp = {};
      months.forEach(function (m) { inc[m] = 0; exp[m] = 0; });
      var totalBal = 0, balBefore = 0, first = months[0];
      list.forEach(function (t) {
        var sign = t.type === 'Income' ? 1 : -1, m = String(t.date).slice(0, 7);
        totalBal += sign * t.amt;
        if (m < first) balBefore += sign * t.amt;
        if (m in inc) { if (sign > 0) inc[m] += t.amt; else exp[m] += t.amt; }
      });
      var sumInc = months.reduce(function (a, m) { return a + inc[m]; }, 0), sumExp = months.reduce(function (a, m) { return a + exp[m]; }, 0);
      var range = monLabel(months[0]) + ' – ' + monLabel(months[5]) + ' ' + months[5].slice(0, 4);
      $('#k-inc').textContent = money(sumInc); $('#k-exp').textContent = money(sumExp);
      $('#k-bal').textContent = money(totalBal);
      var net = sumInc - sumExp, kn = $('#k-net'); kn.textContent = (net >= 0 ? '+' : '−') + money(Math.abs(net)); kn.style.color = net >= 0 ? 'var(--ok)' : 'var(--ruby-text)';
      $$('[data-range]').forEach(function (e) { e.textContent = range; });

      // monthly bars
      var max = Math.max(1, Math.max.apply(null, months.map(function (m) { return Math.max(inc[m], exp[m]); })));
      $('#bars').innerHTML = months.map(function (m) {
        var l = monLabel(m);
        return '<div class="m" tabindex="0" aria-label="' + l + ': income ' + money(inc[m]) + ', expenses ' + money(exp[m]) + '"><span class="tip">' + l + ' · In ' + money(inc[m], 1) + ' · Out ' + money(exp[m], 1) + '</span><span class="b bi" style="height:' + (inc[m] / max * 100) + '%"></span><span class="b be" style="height:' + (exp[m] / max * 100) + '%"></span></div>';
      }).join('');
      $('#bars-x').innerHTML = months.map(function (m) { return '<span>' + monLabel(m) + '</span>'; }).join('');

      // balance trend (end of each month)
      var bal = [], run = balBefore;
      months.forEach(function (m) { run += inc[m] - exp[m]; bal.push(run); });
      var lo = Math.min.apply(null, bal.concat([0])), hi = Math.max.apply(null, bal.concat([1]));
      if (hi === lo) hi = lo + 1;
      var X = function (i) { return 60 + i * 102; }, Y = function (v) { return 210 - (v - lo) / (hi - lo) * 180; };
      var pts = bal.map(function (v, i) { return X(i) + ',' + Y(v).toFixed(1); }).join(' ');
      $('#trend').innerHTML =
        '<g stroke="rgba(41,37,38,.1)"><line x1="40" y1="30" x2="590" y2="30"/><line x1="40" y1="120" x2="590" y2="120"/><line x1="40" y1="210" x2="590" y2="210" stroke="rgba(41,37,38,.25)"/></g>' +
        '<g font-family="Inter, sans-serif" font-size="11" fill="#7A7072"><text x="0" y="34">' + esc(money(hi, 1)) + '</text><text x="0" y="214">' + esc(money(lo, 1)) + '</text></g>' +
        '<path d="M' + X(0) + ' 210 L' + pts.split(' ').join(' L') + ' L' + X(5) + ' 210 Z" fill="rgba(185,35,43,.08)"/>' +
        '<polyline points="' + pts + '" fill="none" stroke="#B9232B" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
        bal.map(function (v, i) { return '<circle cx="' + X(i) + '" cy="' + Y(v).toFixed(1) + '" r="4.5" fill="#FFFCF5" stroke="#B9232B" stroke-width="2.5"><title>' + esc(monLabel(months[i]) + ': ' + money(v)) + '</title></circle>'; }).join('') +
        '<g font-family="Inter, sans-serif" font-size="11" fill="#5E5557" text-anchor="middle">' + months.map(function (m, i) { return '<text x="' + X(i) + '" y="234">' + esc(monLabel(m)) + '</text>'; }).join('') + '</g>';
      $('#trend').setAttribute('aria-label', 'Balance at the end of each month, ' + range);

      // expense breakdown, this month
      var cur = months[5], cats = {}, catTotal = 0;
      list.forEach(function (t) { if (t.type !== 'Income' && String(t.date).slice(0, 7) === cur) { cats[t.cat] = (cats[t.cat] || 0) + t.amt; catTotal += t.amt; } });
      $('#cat-month').textContent = new Date(+cur.slice(0, 4), +cur.slice(5) - 1, 1).toLocaleDateString(RubyPrefs.locale(), { month: 'long' });
      $('#cat-total').textContent = money(catTotal, 1);
      var rows = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
      $('#cats').innerHTML = rows.map(function (c) {
        var pct = Math.round(cats[c] / catTotal * 100) + '%';
        return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px"><span>' + esc(RubyPrefs.t(c)) + '</span><span class="num" style="font-weight:650">' + money(cats[c], 1) + ' · ' + pct + '</span></div><div class="catbar"><i style="width:' + pct + '"></i></div></div>';
      }).join('') || '<p class="small" style="margin:0">' + esc(RubyPrefs.t('No expenses recorded this month.')) + '</p>';
    }

    function dateLabel(d) { var p = String(d).split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(RubyPrefs.locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : esc(d); }
    function paintTx() {
      var canEdit = can('finance.records.manage');
      var q = ($('#tx-q').value || '').trim().toLowerCase();
      $$('[data-txf]').forEach(function (b) { var on = b.getAttribute('data-txf') === filter; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      var rows = list.filter(function (t) {
        if (filter !== 'all' && (filter === 'inc') !== (t.type === 'Income')) return false;
        return !q || (t.desc + ' ' + t.cat + ' ' + RubyPrefs.t(t.cat) + ' ' + t.byName).toLowerCase().indexOf(q) > -1;
      });
      $('#tx-count').textContent = rows.length;
      $('#tx-body').innerHTML = rows.map(function (t) {
        var isInc = t.type === 'Income';
        var rc = /^https?:\/\//i.test(t.receipt) ? '<a class="fin-rc" href="' + esc(t.receipt) + '" target="_blank" rel="noopener">' + esc(RubyPrefs.t('Open')) + '</a>' : '<span class="micro">—</span>';
        return '<tr><td class="fin-date">' + dateLabel(t.date) + '</td>' +
          '<td><span class="fin-desc"><span class="fin-dot ' + (isInc ? 'in' : 'out') + '" aria-hidden="true">' + (isInc ? '↗' : '↘') + '</span><span><strong data-no-i18n>' + esc(t.desc) + '</strong><span class="micro" data-no-i18n>' + esc(t.byName) + '</span></span></span></td>' +
          '<td><span class="fin-cat">' + esc(RubyPrefs.t(t.cat)) + '</span></td><td>' + rc + '</td>' +
          '<td class="r num fin-amt-cell ' + (isInc ? 'in' : 'out') + '"><span class="sr-only">' + esc(RubyPrefs.t(t.type)) + ' </span>' + (isInc ? '+' : '−') + money(t.amt) + '</td>' +
          (canEdit ? '<td class="r"><button type="button" class="ent-btn del" data-del-tx="' + esc(t.id) + '" aria-label="Delete transaction"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></td>' : '') + '</tr>';
      }).join('') || '<tr><td colspan="6" class="small" style="text-align:center;padding:32px">' + esc(RubyPrefs.t(list.length ? 'No transactions match.' : 'No transactions yet.')) + '</td></tr>';
      $('#tx-del-h').hidden = !canEdit;
    }

    function load() {
      $('#tx-body').innerHTML = '<tr><td colspan="7" class="small" style="text-align:center;padding:28px">' + esc(RubyPrefs.t('Loading…')) + '</td></tr>';
      window.RubyAuth.txList().then(function (res) { list = res; paintCharts(); paintTx(); }, function (e) {
        if (window.console) console.warn('[Rubytious] finance:', e && e.code, e);
        var box = $('#fin-err'); box.hidden = false;
        box.textContent = RubyPrefs.t(e && e.code === 'permission-denied' ? 'The database refused access. Ask an administrator to check that your account is active and the Firestore rules are published.' : 'Could not load transactions. Please try again.');
        $('#tx-body').innerHTML = '';
      });
    }

    function bindAdd() {
      var form = $('#tx-form');
      $('#t-date').value = todayKey();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var desc = $('#t-desc'), amt = $('#t-amt'), rc = $('#t-receipt');
        var ok = true;
        function err(input, msg) {
          var out = document.getElementById(input.getAttribute('aria-describedby'));
          input.classList.toggle('is-error', !!msg);
          if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
          out.textContent = msg ? RubyPrefs.t(msg) : ''; out.hidden = !msg; if (msg) ok = false;
        }
        err(desc, desc.value.trim() ? '' : 'Add a description.');
        err(amt, parseFloat(amt.value) > 0 ? '' : 'Enter an amount greater than 0.');
        err(rc, !rc.value.trim() || /^https?:\/\/\S+$/i.test(rc.value.trim()) ? '' : 'Paste a full link that starts with https://');
        if (!$('#t-date').value) ok = false;
        $('#t-type').value = ($('.fin-type .on') || {}).getAttribute ? $('.fin-type .on').getAttribute('data-ttype') : 'Expense';
        if (!ok) { var f1 = $('[aria-invalid=true]', form); if (f1) f1.focus(); return; }
        var btn = $('[type=submit]', form); btn.disabled = true;
        var t = { date: $('#t-date').value, desc: desc.value.trim(), cat: $('#t-cat').value, type: $('#t-type').value, amt: parseFloat(amt.value), receipt: rc.value.trim() };
        window.RubyAuth.txAdd(t).then(function () {
          audit('added ' + t.type.toLowerCase() + ' “' + t.desc + '” ' + money(t.amt), 'Finance');
          $('#t-desc').value = ''; $('#t-amt').value = ''; $('#t-receipt').value = ''; $('#t-date').value = todayKey(); btn.disabled = false;
          var sv = $('#tx-saved'); sv.hidden = false; setTimeout(function () { sv.hidden = true; }, 3000);
          load();
        }, function (e2) {
          btn.disabled = false;
          var box = $('#fin-err'); box.hidden = false; box.textContent = RubyPrefs.t('Could not save. Only administrators and the finance team can record transactions.');
          if (window.console) console.warn('[Rubytious] add tx:', e2 && e2.code, e2);
        });
      });
    }

    function paint() {
      if (!can('finance.view')) { deny(main, 'finance.view'); return; }
      main.innerHTML = tpl;
      var canEdit = can('finance.records.manage');
      $('#access-label').textContent = RubyPrefs.t(canEdit ? 'You can view and record transactions' : 'View only — administrators and the finance team record transactions');
      $('#add-panel').hidden = true;
      $('#open-add').hidden = !canEdit;
      $('#open-add').addEventListener('click', function () { $('#add-panel').hidden = false; this.hidden = true; $('#t-amt').focus(); });
      $('#close-add').addEventListener('click', function () { $('#add-panel').hidden = true; $('#open-add').hidden = false; $('#open-add').focus(); });
      $('.fin-type').addEventListener('click', function (e) {
        var b = e.target.closest('[data-ttype]'); if (!b) return;
        $$('.fin-type [data-ttype]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
        $('#t-type').value = b.getAttribute('data-ttype');
        $('#t-cat').value = b.getAttribute('data-ttype') === 'Income' ? 'Client project' : 'Software & tools';
      });
      $('#tx-q').addEventListener('input', paintTx);
      $$('[data-txf]').forEach(function (b) { b.addEventListener('click', function () { filter = b.getAttribute('data-txf'); paintTx(); }); });
      $('#tx-body').addEventListener('click', function (e) {
        var b = e.target.closest('[data-del-tx]'); if (!b) return;
        var t = list.filter(function (x) { return x.id === b.getAttribute('data-del-tx'); })[0]; if (!t) return;
        if (!confirm((TH() ? 'ลบรายการ “' : 'Delete “') + t.desc + '”?')) return;
        window.RubyAuth.txDelete(t.id).then(function () { audit('deleted ' + t.type.toLowerCase() + ' “' + t.desc + '” ' + money(t.amt), 'Finance'); load(); },
          function () { alert(RubyPrefs.t('Could not delete. Please try again.')); });
      });
      $('#export-tx').addEventListener('click', function () {
        var rows = [['Date', 'Type', 'Category', 'Description', 'Amount', 'Receipt', 'Recorded by']].concat(list.map(function (t) { return [t.date, t.type, t.cat, t.desc, (t.type === 'Income' ? 1 : -1) * t.amt, t.receipt, t.byName]; }));
        var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
        var url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
        var a = document.createElement('a'); a.href = url; a.download = 'finance-' + todayKey() + '.csv';
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        audit('exported finance report (' + list.length + ' rows)', 'Finance');
      });
      if (canEdit) bindAdd();
      if (!window.RubyAuth || !window.RubyAuth.txList) { $('#fin-err').hidden = false; $('#fin-err').textContent = RubyPrefs.t('Could not load Firebase. Reload the page.'); return; }
      load();
      if (location.hash === '#records') { var r = $('#records'); if (r) r.scrollIntoView(); }
    }
    paint();
  }

  /* ================================================================== RESUME */
  // Section headings printed on the CV, per CV language (independent of the portal UI language).
  var CV_H = {
    en: { summary: 'Professional Summary', exp: 'Work Experience', edu: 'Education', skills: 'Skills', projects: 'Projects', certs: 'Certifications', langs: 'Languages', act: 'Activities & Leadership', contact: 'Contact', present: 'Present',
      comp: 'Key Competencies', pubs: 'Publications', awards: 'Awards',
      /* CV (academic format) */
      cvPos: 'Position', cvDept: 'Department / Faculty / Institute', cvMember: 'Membership', cvExp: 'Work experience:', cvProj: 'Ongoing and Completed Research Project',
      cvPub: 'Publication', cvCert: 'Certificates', cvSkills: 'Skills & Abilities:', cvAwards: 'Awards', cvInterest: 'Areas of Interest:', cvLang: 'Language Skills', email: 'E-mail',
      /* executive resume */
      exProfile: 'Profile', exExp: 'Professional Experience', exCert: 'Certifications & Training', exTools: 'Tools', exCore: 'Core Skills' },
    th: { summary: 'ข้อมูลโดยสรุป', exp: 'ประสบการณ์การทำงาน', edu: 'ประวัติการศึกษา', skills: 'ทักษะ', projects: 'โครงการและผลงาน', certs: 'ใบรับรอง', langs: 'ภาษา', act: 'กิจกรรมและความเป็นผู้นำ', contact: 'ติดต่อ', present: 'ปัจจุบัน',
      comp: 'ความสามารถหลัก', pubs: 'ผลงานตีพิมพ์', awards: 'รางวัล',
      cvPos: 'ตำแหน่ง', cvDept: 'หน่วยงาน / คณะ / สถาบัน', cvMember: 'การเป็นสมาชิก', cvExp: 'ประสบการณ์การทำงาน', cvProj: 'โครงการวิจัยที่ดำเนินการอยู่และเสร็จสิ้นแล้ว',
      cvPub: 'ผลงานตีพิมพ์', cvCert: 'ใบรับรอง', cvSkills: 'ทักษะและความสามารถ', cvAwards: 'รางวัล', cvInterest: 'ความสนใจ', cvLang: 'ทักษะด้านภาษา', email: 'อีเมล',
      exProfile: 'ข้อมูลโดยสรุป', exExp: 'ประสบการณ์การทำงาน', exCert: 'ใบรับรองและการอบรม', exTools: 'เครื่องมือ', exCore: 'ทักษะหลัก' }
  };
  // Editor labels (portal UI language — translated by i18n.js)
  var LABELS = { summary: 'Professional summary', exp: 'Work experience', edu: 'Education', skills: 'Skills', projects: 'Projects & research', certs: 'Certificates & training', langs: 'Languages', act: 'Activities & leadership',
    comp: 'Key competencies', pubs: 'Publications', awards: 'Awards' };
  var LEVELS = ['Native', 'Fluent (C2)', 'Advanced (C1)', 'Upper-intermediate (B2)', 'Intermediate (B1)', 'Elementary (A2)', 'Beginner (A1)'];
  var LEVELS_TH = ['ภาษาแม่', 'คล่องแคล่ว (C2)', 'ดีมาก (C1)', 'ดี (B2)', 'ปานกลาง (B1)', 'พื้นฐาน (A2)', 'เริ่มต้น (A1)'];
  // field: [key, label, type, placeholder, full-width]
  var SCHEMA = {
    exp: { add: 'Add position', title: ['title', 'org'], fields: [
      ['title', 'Job title', 'text', 'e.g. Marketing Executive'], ['org', 'Company / organisation', 'text', 'e.g. Rubytious Co., Ltd.'],
      ['location', 'City, country', 'text', 'e.g. Bangkok, Thailand'], ['type', 'Employment type', 'text', 'e.g. Full-time, Internship'],
      ['start', 'Start date', 'month'], ['end', 'End date', 'month'], ['current', 'I currently work here', 'check'],
      ['bullets', 'Responsibilities and achievements (one per line)', 'area', 'Start with an action verb and add numbers where you can, e.g. “Grew Instagram followers by 40% in 6 months”', 1]] },
    edu: { add: 'Add education', title: ['degree', 'school'], fields: [
      ['degree', 'Degree and major', 'text', 'e.g. Bachelor of Science in Computer Science'], ['school', 'University / school', 'text', 'e.g. Naresuan University'],
      ['location', 'City, country', 'text', 'e.g. Phitsanulok, Thailand'], ['gpa', 'GPA / honours (optional)', 'text', 'e.g. GPA 3.65 / 4.00'],
      ['start', 'Start date', 'month'], ['end', 'Graduation date (or expected)', 'month'], ['current', 'Currently studying', 'check'],
      ['bullets', 'Details (one per line, optional)', 'area', 'Relevant coursework, thesis, exchange programme…', 1]] },
    skills: { add: 'Add skill group', title: ['group'], fields: [
      ['group', 'Category', 'text', 'e.g. Technical, Design, Tools'], ['items', 'Skills (separate with commas)', 'text', 'e.g. Figma, Adobe Illustrator, HTML/CSS'],
      ['pub', 'Show on the company website', 'check']] },
    projects: { add: 'Add project', title: ['name', 'role'], fields: [
      ['name', 'Project name', 'text', 'e.g. ConWork'], ['role', 'Your role', 'text', 'e.g. UX/UI Designer'],
      ['org', 'Organisation (optional)', 'text', 'e.g. Naresuan University, Thailand'], ['status', 'Status (optional)', 'text', 'e.g. Completed / Ongoing'],
      ['link', 'Link (optional)', 'text', 'e.g. github.com/you/project'], ['start', 'Start date', 'month'], ['end', 'End date', 'month'], ['current', 'Ongoing', 'check'],
      ['bullets', 'What you did and the result (one per line)', 'area', 'Tools used, your contribution and the outcome', 1],
      ['pub', 'Show on the company website (name, role, year, link and description)', 'check']] },
    certs: { add: 'Add certificate', title: ['name', 'issuer'], fields: [
      ['name', 'Certificate / award name', 'text', 'e.g. Google Data Analytics Certificate'], ['issuer', 'Issued by', 'text', 'e.g. Google / Coursera'],
      ['date', 'Date', 'month'], ['cred', 'Credential ID or URL (optional)', 'text', ''],
      ['pub', 'Show on the company website (name, issuer and year only)', 'check']] },
    langs: { add: 'Add language', title: ['name', 'level'], fields: [
      ['name', 'Language', 'text', 'e.g. English'], ['level', 'Level (CEFR)', 'level']] },
    comp: { add: 'Add competency', title: ['title'], fields: [
      ['title', 'Competency', 'text', 'e.g. Digital Project Management & Strategy', 1], ['desc', 'Description', 'area', 'One or two lines that prove it', 1]] },
    pubs: { add: 'Add publication', title: ['citation'], fields: [
      ['citation', 'Citation', 'area', 'Authors. (Year). Title. Journal / Conference.', 1]] },
    awards: { add: 'Add award', title: ['name'], fields: [
      ['name', 'Award', 'text', 'e.g. First runner-up, Smart Start Idea'], ['by', 'Given by (optional)', 'text', 'e.g. GSB Startup, Naresuan University'], ['date', 'Date', 'month']] },
    act: { add: 'Add activity', title: ['title', 'org'], fields: [
      ['title', 'Role / activity', 'text', 'e.g. President'], ['org', 'Organisation / club', 'text', 'e.g. Student Union'],
      ['start', 'Start date', 'month'], ['end', 'End date', 'month'], ['current', 'Ongoing', 'check'],
      ['bullets', 'Details (one per line)', 'area', '', 1]] }
  };
  var ENTRY_KEYS = ['exp', 'edu', 'comp', 'skills', 'projects', 'pubs', 'certs', 'awards', 'langs', 'act'];
  function svg(d, w) { return '<svg width="' + (w || 16) + '" height="' + (w || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICO = {
    up: svg('<path d="M6 15l6-6 6 6"/>'), down: svg('<path d="M6 9l6 6 6-6"/>'),
    del: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 15),
    grip: svg('<circle cx="9" cy="7" r="1"/><circle cx="15" cy="7" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="17" r="1"/><circle cx="15" cy="17" r="1"/>', 16)
  };
  var SEC_PATHS = {
    exp: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    edu: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
    skills: '<path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.8z"/>',
    projects: '<path d="M3 7h6l2 2h10v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
    certs: '<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/>',
    langs: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    act: '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 18.5a4 4 0 0 1 6.5-3"/>'
  };
  function SEC_IC(k) { return '<span class="sum-ic" aria-hidden="true">' + svg(SEC_PATHS[k] || '', 18) + '</span>'; }
  var PUBLIC_KEYS = ['skills', 'projects', 'certs'];
  /* Each signed-in member has their own copy in this browser; Firestore (cvs/{uid}) is the real copy. */
  function cvKey() { var s = session() || {}; return 'ruby.cv.' + (s.uid || 'local'); }
  var FONTS = {
    garamond: "'EB Garamond', Garamond, Sarabun, serif",
    times: "Tinos, 'Times New Roman', Times, Sarabun, serif",
    arial: "Arimo, Arial, Helvetica, Sarabun, sans-serif",
    calibri: "Carlito, Calibri, Sarabun, sans-serif",
    sarabun: "Sarabun, 'TH Sarabun New', Tahoma, sans-serif"
  };
  var PAPER = { a4: { w: 793.7, h: 1122.5, margin: '18mm', css: 'A4' }, letter: { w: 816, h: 1056, margin: '0.75in', css: 'letter' } };
  /* page margins per format: the CV format uses 25 mm like the sample; Executive is full-bleed (its sidebar reaches the edge) */
  function pageMargin(d) { var pp = PAPER[d.paper] || PAPER.a4; return d.doc === 'cv' ? '22mm' : (d.tpl === 'exec' ? '0' : pp.margin); }
  function marginPx(d) { return d.doc === 'cv' ? 83 : (d.tpl === 'exec' ? 0 : (d.paper === 'letter' ? 72 : 68)); }
  function sheetClass(d) { return 'sheet ' + (d.doc === 'cv' ? 'fmt-cv' : 'tpl-' + d.tpl) + (d.paper === 'letter' ? ' letter' : ''); }

  function blankCV(s) {
    var d = { v: 2, tpl: 'classic', font: 'garamond', size: '10.5', paper: 'a4', cvlang: 'en', accent: '#1F3A5F', photo: null, showPhoto: false,
      vis: 'company', consent: false,
      doc: 'resume',
      p: { prefix: '', name: '', headline: '', email: '', phone: '', location: '', address: '', link: '', web: '', summary: '', affiliation: '', membership: '', interests: '' },
      order: ['summary', 'comp', 'exp', 'edu', 'skills', 'projects', 'pubs', 'certs', 'awards', 'langs', 'act'], hidden: {} };
    ENTRY_KEYS.forEach(function (k) { d[k] = []; });
    if (s) { d.p.name = s.name || ''; d.p.email = s.email || ''; }
    return d;
  }
  function loadCV(s) {
    var d = store(cvKey());
    if (!d) {   // one-time move of the CV saved before sign-in used Firebase
      d = store('ruby.cv');
      if (d) { try { localStorage.removeItem('ruby.cv'); localStorage.setItem(cvKey(), JSON.stringify(d)); } catch (e) {} }
    }
    if (!d || d.v !== 2) {
      var fresh = blankCV(s);
      if (d && d.p) { // migrate v1: keep real values, drop [placeholders]
        Object.keys(fresh.p).forEach(function (k) { var v = d.p[k]; if (v && !/^\[/.test(v)) fresh.p[k] = v; });
        if (d.vis) fresh.vis = d.vis; fresh.consent = !!d.consent;
      }
      return fresh;
    }
    var b = blankCV();
    Object.keys(b).forEach(function (k) { if (d[k] === undefined) d[k] = b[k]; });
    b.order.forEach(function (k) { if (d.order.indexOf(k) < 0) d.order.push(k); });
    return d;
  }
  window.RubyCV = { load: loadCV, headings: CV_H, levelsTh: LEVELS_TH, levels: LEVELS };

  function initResume() {
    var s = session();
    var draft = loadCV(s);
    var saveTimer = null;

    var cloudTimer = null, cloudBusy = false, cloudAgain = false;
    function saveCloud() {
      clearTimeout(cloudTimer); cloudTimer = null;
      if (!window.RubyAuth || !window.RubyAuth.cvSave) return;
      if (cloudBusy) { cloudAgain = true; return; }
      cloudBusy = true;
      window.RubyAuth.cvSave(draft).then(function (r) {
        $('#save-state').textContent = (TH() ? 'บันทึกในบัญชีของคุณแล้ว · ' : 'Saved to your account · ') + hm(Date.now());
        paintSite(r);
      }, function (err) {
        $('#save-state').textContent = 'Saved on this device only — could not reach the database. It will retry on your next change.';
        if (window.console) console.warn('[Rubytious] CV cloud save:', err && err.code, err);
      }).then(function () {
        cloudBusy = false;
        if (cloudAgain) { cloudAgain = false; saveCloud(); }
      });
    }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && cloudTimer) saveCloud(); });
    function saveNow() {
      try { localStorage.setItem(cvKey(), JSON.stringify(draft)); $('#save-state').textContent = 'Saving…'; }
      catch (e) { $('#save-state').textContent = 'Could not save — the photo may be too large.'; }
      clearTimeout(cloudTimer); cloudTimer = setTimeout(saveCloud, 1200);
      var p = draft.p, filled = ['name', 'headline', 'email', 'summary'].filter(function (k) { return p[k]; }).length + (draft.exp.length || draft.edu.length ? 1 : 0);
      
    }
    function changed() { $('#save-state').textContent = 'Saving…'; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); paintPreview(); }

    /* ---------- format controls ---------- */
    function bindSeg(sel, attr, key, after) {
      $(sel).addEventListener('click', function (e) {
        var b = e.target.closest('[' + attr + ']'); if (!b) return;
        draft[key] = b.getAttribute(attr); paintSeg(sel, attr, key); if (after) after(); changed();
      });
    }
    function paintSeg(sel, attr, key) {
      $$(sel + ' [' + attr + ']').forEach(function (b) { var on = b.getAttribute(attr) === String(draft[key]); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    }
    var SEGS = [['#docs', 'data-doc', 'doc'], ['#tpls', 'data-tpl', 'tpl'], ['#fonts', 'data-font', 'font'], ['#sizes', 'data-size', 'size'], ['#papers', 'data-paper', 'paper'], ['#cvlangs', 'data-cvlang', 'cvlang'], ['#accents', 'data-accent', 'accent']];
    SEGS.forEach(function (g) { bindSeg(g[0], g[1], g[2], g[2] === 'paper' || g[2] === 'tpl' ? setPage : (g[2] === 'doc' ? docChanged : null)); paintSeg(g[0], g[1], g[2]); });
    function setPage() { var pp = PAPER[draft.paper]; $('#cv-page').textContent = '@page{size:' + pp.css + ';margin:' + pageMargin(draft) + '}'; }
    function docChanged() {
      // the CV format looks like the Thai university sample: Sarabun, numbered lists, rules between sections
      if (draft.doc === 'cv' && !draft._fontPicked) { draft.font = 'sarabun'; draft.size = '11'; paintSeg('#fonts', 'data-font', 'font'); paintSeg('#sizes', 'data-size', 'size'); }
      paintDocUI(); setPage();
    }
    function paintDocUI() {
      var cv = draft.doc === 'cv';
      $('#tpl-field').hidden = cv; $('#accent-field').hidden = cv;
      $$('.cv-only').forEach(function (e) { e.hidden = !cv; });
      $('#doc-hint').textContent = RubyPrefs.t(cv ? 'Academic CV format: photo, address, positions, education, research, publications, certificates, skills, awards and interests.' : 'Resume: one or two pages for job applications. Pick a template below.');
    }
    $('#fonts').addEventListener('click', function () { draft._fontPicked = true; });
    paintDocUI();

    /* ---------- personal ---------- */
    $$('[data-p]').forEach(function (input) {
      var k = input.getAttribute('data-p');
      input.value = draft.p[k] || '';
      input.addEventListener('input', function () { draft.p[k] = input.value; changed(); });
    });
    function paintCount() {
      var n = ($('#cv-sum').value || '').trim().length, el = $('#sum-count');
      el.textContent = n + (TH() ? ' ตัวอักษร' : ' characters');
      el.className = 'micro ' + (n > 700 ? 'count-warn' : (n >= 300 ? 'count-ok' : ''));
    }
    $('#cv-sum').addEventListener('input', paintCount); paintCount();

    /* ---------- photo ---------- */
    function paintPhoto() {
      var t = $('#photo-thumb');
      t.style.backgroundImage = draft.photo ? 'url(' + draft.photo + ')' : '';
      t.classList.toggle('has-photo', !!draft.photo);
      t.innerHTML = draft.photo ? '' : '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>' + esc(RubyPrefs.t('Add photo')) + '</span>';
      $('#photo-btn-t').textContent = RubyPrefs.t(draft.photo ? 'Change photo' : 'Upload photo');
      $('#photo-remove').hidden = !draft.photo;
      $('#show-photo').checked = !!draft.showPhoto;
    }
    $('#photo').addEventListener('change', function () {
      var f = this.files[0], out = $('#photo-msg'), input = this;
      if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5 * 1024 * 1024) { out.textContent = 'Use a JPG, PNG or WebP under 5 MB.'; out.className = 'err'; input.value = ''; return; }
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () {
        // crop to 4:5 portrait and shrink so it fits in browser storage
        var W = 480, H = 600, r = Math.max(W / img.width, H / img.height);
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var sw = W / r, sh = H / r;
        c.getContext('2d').drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, W, H);
        draft.photo = c.toDataURL('image/jpeg', 0.85); draft.showPhoto = true;
        URL.revokeObjectURL(url); input.value = '';
        out.textContent = 'Photo added.'; out.className = 'hint';
        paintPhoto(); changed();
      };
      img.onerror = function () { out.textContent = 'This image could not be read.'; out.className = 'err'; };
      img.src = url;
    });
    $('#photo-remove').addEventListener('click', function () { draft.photo = null; draft.showPhoto = false; paintPhoto(); changed(); });
    $('#show-photo').addEventListener('change', function () { draft.showPhoto = this.checked; changed(); });

    /* ---------- entry editors ---------- */
    function entryTitle(k, it) {
      var t = SCHEMA[k].title.map(function (f) { return it[f]; }).filter(Boolean).join(' · ');
      return t || 'New entry';
    }
    function fieldHTML(k, i, f, it) {
      var id = 'f-' + k + '-' + i + '-' + f[0], v = it[f[0]] == null ? '' : it[f[0]];
      var attrs = ' id="' + id + '" data-k="' + k + '" data-i="' + i + '" data-f="' + f[0] + '"';
      if (f[2] === 'check') return '<label class="chk full"><input type="checkbox"' + attrs + (v ? ' checked' : '') + '> ' + f[1] + '</label>';
      var ctl;
      if (f[2] === 'area') ctl = '<textarea class="r-input"' + attrs + ' placeholder="' + esc(f[3] || '') + '">' + esc(v) + '</textarea>';
      else if (f[2] === 'level') ctl = '<select class="r-input"' + attrs + '><option value="">—</option>' + LEVELS.map(function (l, li) { return '<option value="' + li + '"' + (String(v) === String(li) ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select>';
      else ctl = '<input class="r-input" type="' + (f[2] === 'month' ? 'month' : 'text') + '"' + attrs + ' value="' + esc(v) + '" placeholder="' + esc(f[3] || '') + '"' + (f[0] === 'end' && it.current ? ' disabled' : '') + '>';
      return '<div class="field' + (f[4] ? ' full' : '') + '"><label class="label" for="' + id + '">' + f[1] + '</label>' + ctl + '</div>';
    }
    function panelHTML(k) {
      var list = draft[k];
      return '<details class="panel panel-ed" id="ed-' + k + '" data-panel="' + k + '" style="scroll-margin-top:16px">' +
        '<summary>' + SEC_IC(k) + '<span>' + LABELS[k] + '</span><span class="cnt' + (list.length ? ' has' : '') + '">' + list.length + '</span></summary><div class="pbody">' +
        list.map(function (it, i) {
          return '<div class="ent"><div class="ent-head"><span class="ent-n" aria-hidden="true">' + (i + 1) + '</span><strong>' + esc(entryTitle(k, it)) + '</strong>' +
            '<span class="ent-tools">' +
            '<button type="button" class="ent-btn" data-act="up" data-k="' + k + '" data-i="' + i + '" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>' + ICO.up + '</button>' +
            '<button type="button" class="ent-btn" data-act="down" data-k="' + k + '" data-i="' + i + '" aria-label="Move down"' + (i === list.length - 1 ? ' disabled' : '') + '>' + ICO.down + '</button>' +
            '<button type="button" class="ent-btn del" data-act="del" data-k="' + k + '" data-i="' + i + '" aria-label="Delete entry">' + ICO.del + '</button></span></div>' +
            '<div class="fgrid">' + SCHEMA[k].fields.map(function (f) { return fieldHTML(k, i, f, it); }).join('') + '</div></div>';
        }).join('') +
        (list.length ? '' : '<p class="ent-empty">' + esc(RubyPrefs.t('Nothing here yet.')) + '</p>') +
        '<button type="button" class="add-ent" data-act="add" data-k="' + k + '">' + svg('<path d="M12 5v14M5 12h14"/>') + SCHEMA[k].add + '</button>' +
        '</div></details>';
    }
    function paintPanels(openKey, focusLast) {
      var wrap = $('#entry-panels');
      var open = {}; $$('[data-panel]', wrap).forEach(function (d) { open[d.getAttribute('data-panel')] = d.open; });
      if (openKey) open[openKey] = true;
      wrap.innerHTML = ENTRY_KEYS.map(panelHTML).join('');
      $$('[data-panel]', wrap).forEach(function (d) { d.open = !!open[d.getAttribute('data-panel')]; });
      if (focusLast && openKey) { var ents = $$('#ed-' + openKey + ' .ent'); var last = ents[ents.length - 1]; if (last) { var inp = $('input,textarea', last); if (inp) inp.focus(); } }
    }
    $('#entry-panels').addEventListener('input', function (e) {
      var el = e.target.closest('[data-f]'); if (!el) return;
      var k = el.getAttribute('data-k'), i = Number(el.getAttribute('data-i')), f = el.getAttribute('data-f');
      draft[k][i][f] = el.type === 'checkbox' ? el.checked : el.value;
      if (f === 'current') { var end = $('#f-' + k + '-' + i + '-end'); if (end) end.disabled = el.checked; }
      var head = el.closest('.ent').querySelector('.ent-head strong'); if (head) head.textContent = entryTitle(k, draft[k][i]);
      changed();
    });
    $('#entry-panels').addEventListener('change', function (e) { // checkboxes/selects in some browsers fire only change
      var el = e.target.closest('[data-f]'); if (!el || (el.type !== 'checkbox' && el.tagName !== 'SELECT')) return;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    $('#entry-panels').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var k = b.getAttribute('data-k'), i = Number(b.getAttribute('data-i')), list = draft[k], act = b.getAttribute('data-act');
      if (act === 'add') { list.push(PUBLIC_KEYS.indexOf(k) > -1 ? { pub: true } : {}); paintPanels(k, true); changed(); return; }
      if (act === 'del') { if (!confirm(RubyPrefs.lang() === 'th' ? 'ลบรายการนี้?' : 'Delete this entry?')) return; list.splice(i, 1); }
      var ni = i;
      if (act === 'up' && i > 0) { var t = list[i - 1]; list[i - 1] = list[i]; list[i] = t; ni = i - 1; }
      if (act === 'down' && i < list.length - 1) { var t2 = list[i + 1]; list[i + 1] = list[i]; list[i] = t2; ni = i + 1; }
      paintPanels(k); changed();
      // keep keyboard focus on the item that moved (or near the one that was deleted)
      var again = act === 'del'
        ? ($('#ed-' + k + ' [data-act="del"][data-i="' + Math.min(i, list.length - 1) + '"]') || $('#ed-' + k + ' [data-act="add"]'))
        : $('#ed-' + k + ' [data-act="' + act + '"][data-i="' + ni + '"]');
      if (again && again.disabled) again = $('#ed-' + k + ' [data-act="' + (act === 'up' ? 'down' : 'up') + '"][data-i="' + ni + '"]');
      if (again) again.focus({ preventScroll: true });
    });

    /* ---------- section order ---------- */
    function paintSections() {
      $('#sec-list').innerHTML = draft.order.map(function (k, i) {
        var hid = !!draft.hidden[k];
        return '<div class="sec-row' + (hid ? ' is-off' : '') + '"><span class="sec-grip" aria-hidden="true">' + ICO.grip + '</span><span class="sec-name">' + LABELS[k] + '</span>' +
          '<button type="button" class="sec-vis" data-hide="' + k + '" aria-pressed="' + !hid + '"><span class="sw" aria-hidden="true"></span>' + (hid ? 'Hidden' : 'Shown') + '</button>' +
          '<button type="button" class="ent-btn" data-move="' + i + '" data-dir="-1" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>' + ICO.up + '</button>' +
          '<button type="button" class="ent-btn" data-move="' + i + '" data-dir="1" aria-label="Move down"' + (i === draft.order.length - 1 ? ' disabled' : '') + '>' + ICO.down + '</button></div>';
      }).join('');
    }
    $('#sec-list').addEventListener('click', function (e) {
      var mv = e.target.closest('[data-move]'), hd = e.target.closest('[data-hide]');
      if (mv) {
        var i = Number(mv.getAttribute('data-move')), j = i + Number(mv.getAttribute('data-dir'));
        var o = draft.order; var t = o[i]; o[i] = o[j]; o[j] = t;
        paintSections(); changed();
        var again = $('[data-move="' + j + '"][data-dir="' + mv.getAttribute('data-dir') + '"]'); if (again && !again.disabled) again.focus();
      }
      if (hd) { var k = hd.getAttribute('data-hide'); draft.hidden[k] = !draft.hidden[k]; paintSections(); changed(); }
    });

    /* ---------- company website ---------- */
    function paintSite(r) {
      var el = $('#site-state'); if (!el) return;
      r = r || {};
      var n = PUBLIC_KEYS.reduce(function (sum, k) { return sum + draft[k].filter(function (it) { return it.pub === true; }).length; }, 0);
      var msg, cls;
      if (r.site === 'ok') { msg = TH() ? 'แสดงบนหน้าทีมของเราแล้ว · ' + n + ' รายการ' : 'Live on the Our Team page · ' + n + ' item(s) shown'; cls = 'b-ok'; }
      else if (r.site === 'error') { msg = 'Could not update the website. Ask an administrator to check the team_public rules.'; cls = 'b-warn'; }
      else if (r.site === 'not-linked' || (r.publicId === '' && r.site !== undefined)) { msg = 'Not linked to a website card yet. An administrator needs to set publicId on your profile.'; cls = 'b-mute'; }
      else { msg = TH() ? 'ติ๊กให้แสดงบนเว็บไซต์ ' + n + ' รายการ' : n + ' item(s) ticked to show on the website'; cls = 'b-info'; }
      el.textContent = msg; el.className = 'badge site-badge ' + cls;
    }

    /* ---------- member page extras (values, vision, what to show) ---------- */
    if (!draft.site) draft.site = { values: '', valuesDesc: '', vision: '', edu: true, email: false, phone: false };
    $$('[data-site]').forEach(function (i) {
      var k = i.getAttribute('data-site'); i.value = draft.site[k] || '';
      i.addEventListener('input', function () { draft.site[k] = i.value; changed(); });
    });
    $$('[data-site-flag]').forEach(function (i) {
      var k = i.getAttribute('data-site-flag'); i.checked = draft.site[k] !== false && (k === 'edu' || draft.site[k] === true);
      i.addEventListener('change', function () { draft.site[k] = i.checked; changed(); });
    });
    if (window.__cvCloud && window.__cvCloud.publicId) { $('#site-link').href = '../member.html?id=' + encodeURIComponent(window.__cvCloud.publicId); $('#site-link').textContent = RubyPrefs.t('Open my member page'); }

    /* ---------- share my CV ---------- */
    var people = [], shared = (window.__cvCloud && window.__cvCloud.sharedWith) || [];
    function paintShare() {
      var box = $('#share-list'); if (!box) return;
      if (!people.length) { box.innerHTML = '<p class="hint">No other active members yet. They appear here after they sign in for the first time.</p>'; return; }
      box.innerHTML = people.map(function (m) {
        return '<label class="share-row"><input type="checkbox" value="' + esc(m.uid) + '"' + (shared.indexOf(m.uid) > -1 ? ' checked' : '') + '>' +
          '<span class="avatar" aria-hidden="true">' + esc(initials(m.name)) + '</span>' +
          '<span class="uc-txt" data-no-i18n><strong>' + esc(m.name) + '</strong><span>' + esc(m.position || m.email || '') + '</span></span></label>';
      }).join('');
    }
    function loadPeople() {
      if (!window.RubyAuth || !window.RubyAuth.team) { $('#share-list').innerHTML = '<p class="hint">Sharing needs a connection to the database.</p>'; return; }
      window.RubyAuth.team().then(function (list) { people = list; paintShare(); }, function (err) {
        $('#share-list').innerHTML = '<p class="err">Could not load the team list. Check the Firestore rules for directory.</p>';
        if (window.console) console.warn('[Rubytious] team list:', err && err.code, err);
      });
    }
    $('#share-save').addEventListener('click', function () {
      var btn = this, out = $('#share-msg');
      var uids = $$('#share-list input:checked').map(function (c) { return c.value; });
      btn.disabled = true; out.textContent = 'Saving…'; out.className = 'pf-msg';
      window.RubyAuth.share(uids, people).then(function (r) {
        shared = uids; btn.disabled = false;
        var sent = r.results.filter(function (x) { return x.status === 'sent'; }).length;
        var noMail = r.results.some(function (x) { return x.status === 'not-configured'; });
        var failed = r.results.filter(function (x) { return x.status === 'error'; }).map(function (x) { return x.name; });
        var parts = ['Sharing saved.'];
        if (sent) parts.push(TH() ? 'ส่งอีเมลแล้ว ' + sent + ' คน' : 'Email sent to ' + sent + ' person(s).');
        if (failed.length) parts.push((TH() ? 'ส่งอีเมลไม่สำเร็จ: ' : 'Email failed for: ') + failed.join(', ') + '.');
        if (noMail && r.added.length) parts.push('Email is not set up yet — send them this link yourself.');
        if (TH()) parts = parts.map(function (x) { return RubyPrefs.t ? RubyPrefs.t(x) : x; });
        out.textContent = parts.join(' '); out.className = 'pf-msg ' + (failed.length ? 'err' : 'ok');
        $('#share-link').value = r.link; $('#share-link-row').hidden = !(noMail || failed.length);
      }, function (err) {
        btn.disabled = false; out.textContent = 'Could not save sharing. Please try again.'; out.className = 'pf-msg err';
        if (window.console) console.warn('[Rubytious] share:', err && err.code, err);
      });
    });
    $('#share-copy').addEventListener('click', function () {
      var i = $('#share-link'); i.select();
      (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).then(function () { $('#share-copy').textContent = 'Copied'; }, function () { document.execCommand('copy'); });
    });

    /* ---------- preview ---------- */
    function paintPreview() {
      var el = $('#cv');
      el.className = sheetClass(draft);
      el.style.setProperty('--cv-font', FONTS[draft.font] || FONTS.garamond);
      el.style.setProperty('--cv-size', draft.size + 'pt');
      el.style.setProperty('--cv-accent', draft.accent);
      el.setAttribute('lang', draft.cvlang);
      el.innerHTML = renderCV(draft, { preview: true });
      fit();
      $('#pv-label').textContent = (draft.paper === 'letter' ? 'US LETTER' : 'A4') + ' · ' + ({ garamond: 'GARAMOND', times: 'TIMES NEW ROMAN', arial: 'ARIAL', calibri: 'CALIBRI', sarabun: 'SARABUN' })[draft.font] + ' · ' + draft.size + ' PT';
    }
    function fit() {
      var outer = $('#pv-outer'), scale = $('#pv-scale'), sheet = $('#cv'), pp = PAPER[draft.paper];
      var w = outer.clientWidth || 600, k = Math.min(1, w / pp.w);
      scale.style.transform = 'scale(' + k + ')';
      scale.style.width = pp.w + 'px';
      var h = sheet.offsetHeight;
      outer.style.height = Math.ceil(h * k) + 'px';
      $$('.pv-guide', outer).forEach(function (g) { g.remove(); });
      // printable height per page = paper height minus top+bottom margins
      var mPx = marginPx(draft), usable = pp.h - 2 * mPx, content = h - 2 * mPx;
      var pages = Math.max(1, Math.ceil((content - 1) / usable));
      for (var n = 1; n < pages; n++) {
        var g = document.createElement('div'); g.className = 'pv-guide';
        g.style.top = Math.round((mPx + usable * n) * k) + 'px';
        g.innerHTML = '<span>' + (RubyPrefs.lang() === 'th' ? 'หน้า ' : 'Page ') + (n + 1) + '</span>';
        outer.appendChild(g);
      }
      $('#pv-pages').textContent = RubyPrefs.lang() === 'th' ? pages + ' หน้า' : pages + (pages > 1 ? ' pages' : ' page');
    }
    if (window.ResizeObserver) new ResizeObserver(function () { fit(); }).observe($('#pv-outer'));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

    /* ---------- actions ---------- */
    $('#download-pdf').addEventListener('click', function () {
      clearTimeout(saveTimer); saveNow();
      var t = document.title;
      document.title = ((draft.p.name || 'CV').trim().replace(/\s+/g, '_')) + '_CV';
      setTimeout(function () { window.print(); document.title = t; }, 50);
    });
    $('#export-json').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = ((draft.p.name || 'cv').trim().replace(/\s+/g, '_')) + '_cv-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    $('#import-json').addEventListener('change', function () {
      var f = this.files[0], input = this; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var d = JSON.parse(r.result);
          if (!d || d.v !== 2 || !d.p) throw new Error('bad');
          localStorage.setItem(cvKey(), JSON.stringify(d));
          var go = function () { location.reload(); };
          if (window.RubyAuth && window.RubyAuth.cvSave) window.RubyAuth.cvSave(d).then(go, go); else go();
        } catch (e) { $('#save-state').textContent = RubyPrefs.lang() === 'th' ? 'ไฟล์นี้ไม่ใช่ไฟล์สำรอง CV' : 'This file is not a CV backup.'; }
        input.value = '';
      };
      r.readAsText(f);
    });
    $('#reset-cv').addEventListener('click', function () {
      if (!confirm(RubyPrefs.lang() === 'th' ? 'ล้างข้อมูล CV ทั้งหมดในบัญชีของคุณ? ย้อนกลับไม่ได้ (ควร Export backup ก่อน)' : 'Clear all CV data in your account? This cannot be undone (export a backup first).')) return;
      var blank = blankCV(session());
      try { localStorage.setItem(cvKey(), JSON.stringify(blank)); } catch (e) {}
      var go = function () { location.reload(); };
      if (window.RubyAuth && window.RubyAuth.cvSave) window.RubyAuth.cvSave(blank).then(go, go); else go();
    });

    setPage(); paintPhoto(); paintPanels(); paintSections(); paintPreview();
    var cloud = window.__cvCloud || {};
    paintSite({ publicId: cloud.publicId, site: cloud.publicId === '' ? 'not-linked' : undefined });
    loadPeople();
    if (location.hash) { var tgt = $(location.hash); if (tgt) { if (tgt.tagName === 'DETAILS') tgt.open = true; tgt.scrollIntoView(); } }
    $('#save-state').textContent = window.__cvCloudErr ? 'Could not reach the database — showing the copy saved on this device.' :
      (cloud.cv ? 'Saved to your account' : 'Start filling in — your CV saves to your account automatically');
    if (!cloud.cv && !window.__cvCloudErr && (draft.p.name || draft.exp.length)) saveNow();   // first upload of a CV made before
  }

  /* Renders CV HTML from data. Shared by the builder and the portfolio page. */
  function renderCV(d, opt) {
    opt = opt || {};
    var L = CV_H[d.cvlang] || CV_H.en, th = d.cvlang === 'th', p = d.p, pv = opt.preview;
    function ph(v, hint) { return v ? esc(v) : (pv ? '<span class="ph">' + esc(hint) + '</span>' : ''); }
    function mon(v) {
      if (!v) return '';
      var a = v.split('-'); if (a.length < 2) return esc(v);
      return new Date(Number(a[0]), Number(a[1]) - 1, 1).toLocaleDateString(th ? 'th-TH' : 'en-GB', { month: 'short', year: 'numeric' });
    }
    function range(it) {
      var a = mon(it.start), b = it.current ? L.present : mon(it.end);
      return [a, b].filter(Boolean).join(' – ');
    }
    function bullets(t) {
      var lines = String(t || '').split('\n').map(function (x) { return x.replace(/^\s*[-•*·]\s*/, '').trim(); }).filter(Boolean);
      return lines.length ? '<ul>' + lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '';
    }
    function row(left, right) { return '<div class="e-row"><span>' + left + '</span><span>' + (right || '') + '</span></div>'; }
    function lvl(v) { if (v === '' || v == null) return ''; var i = Number(v); return (th ? LEVELS_TH : LEVELS)[i] || ''; }
    var R = {
      summary: function () { return p.summary ? '<p>' + esc(p.summary).replace(/\n/g, '<br>') + '</p>' : (pv ? '<p class="ph">' + (th ? 'สรุปเกี่ยวกับตัวคุณ 2–4 ประโยค' : 'A 2–4 sentence summary of who you are and what you do best.') + '</p>' : ''); },
      exp: function () { return d.exp.map(function (it) {
        return '<div class="e">' + row('<strong>' + ph(it.title, th ? 'ตำแหน่ง' : 'Job title') + '</strong>', range(it)) +
          row('<span class="e-sub">' + [esc(it.org || ''), esc(it.type || '')].filter(Boolean).join(' · ') + '</span>', esc(it.location || '')) + bullets(it.bullets) + '</div>'; }).join(''); },
      edu: function () { return d.edu.map(function (it) {
        return '<div class="e">' + row('<strong>' + ph(it.school, th ? 'สถาบันการศึกษา' : 'University') + '</strong>', esc(it.location || '')) +
          row('<span class="e-sub">' + [esc(it.degree || ''), esc(it.gpa || '')].filter(Boolean).join(' · ') + '</span>', range(it)) + bullets(it.bullets) + '</div>'; }).join(''); },
      skills: function () { return d.skills.filter(function (it) { return it.group || it.items; }).map(function (it) {
        return '<p class="sk-line">' + (it.group ? '<strong>' + esc(it.group) + ':</strong> ' : '') + esc(it.items || '') + '</p>'; }).join(''); },
      projects: function () { return d.projects.map(function (it) {
        return '<div class="e">' + row('<strong>' + ph(it.name, th ? 'ชื่อโครงการ' : 'Project name') + '</strong>' + (it.role ? ' <span class="e-sub">· ' + esc(it.role) + '</span>' : ''), [range(it), it.status ? esc(it.status) : ''].filter(Boolean).join(' · ')) +
          (it.org ? '<p class="e-sub">' + esc(it.org) + '</p>' : '') +
          (it.link ? '<p>' + esc(it.link) + '</p>' : '') + bullets(it.bullets) + '</div>'; }).join(''); },
      certs: function () { return d.certs.map(function (it) {
        return '<div class="e">' + row('<strong>' + ph(it.name, th ? 'ชื่อใบรับรอง' : 'Certificate') + '</strong>' + (it.issuer ? ' — ' + esc(it.issuer) : ''), mon(it.date)) +
          (it.cred ? '<p>' + esc(it.cred) + '</p>' : '') + '</div>'; }).join(''); },
      langs: function () { var l = d.langs.filter(function (it) { return it.name; });
        if (!l.length) return '';
        if (d.tpl === 'twocol') return l.map(function (it) { return '<p class="sk-line"><strong>' + esc(it.name) + '</strong>' + (lvl(it.level) ? ' — ' + esc(lvl(it.level)) : '') + '</p>'; }).join('');
        return '<p>' + l.map(function (it) { return '<strong>' + esc(it.name) + '</strong>' + (lvl(it.level) ? ' (' + esc(lvl(it.level)) + ')' : ''); }).join('; ') + '</p>'; },
      comp: function () { return arr('comp').filter(function (c) { return c.title || c.desc; }).map(function (c) { return '<p class="sk-line"><strong>' + esc(c.title || '') + '</strong>' + (c.desc ? (/[:：]\s*$/.test(c.title || '') ? ' ' : ' — ') + esc(c.desc) : '') + '</p>'; }).join(''); },
      pubs: function () { var l = arr('pubs').filter(function (x) { return x.citation; }); return l.length ? '<ol class="cv-ol">' + l.map(function (x) { return '<li>' + esc(x.citation) + '</li>'; }).join('') + '</ol>' : ''; },
      awards: function () { return arr('awards').filter(function (x) { return x.name; }).map(function (x) { return '<div class="e">' + row('<strong>' + esc(x.name) + '</strong>' + (x.by ? ' — ' + esc(x.by) : ''), mon(x.date)) + '</div>'; }).join(''); },
      act: function () { return d.act.map(function (it) {
        return '<div class="e">' + row('<strong>' + ph(it.title, th ? 'บทบาท' : 'Role') + '</strong>' + (it.org ? ', <span class="e-sub">' + esc(it.org) + '</span>' : ''), range(it)) + bullets(it.bullets) + '</div>'; }).join(''); }
    };
    function sec(k) {
      if (d.hidden[k]) return '';
      if (!R[k]) return '';
      var body = R[k](); if (!body) return '';
      return '<section class="cv-sec"><h2>' + L[k] + '</h2>' + body + '</section>';
    }
    function arr(k) { return d[k] || []; }
    function lines(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^\s*[-•*·\d.]+\s*/, '').trim(); }).filter(Boolean); }
    function monLong(v) {
      if (!v) return '';
      var a = v.split('-'); if (a.length < 2) return esc(v);
      return new Date(Number(a[0]), Number(a[1]) - 1, 1).toLocaleDateString(th ? 'th-TH' : 'en-GB', { month: 'long', year: 'numeric' });
    }
    function yr(v) { return v ? (th ? String(Number(String(v).slice(0, 4)) + 543) : String(v).slice(0, 4)) : ''; }
    function sentence(parts) { var t = parts.filter(Boolean).map(function (x) { return String(x).trim(); }).filter(Boolean).join(', '); return t ? esc(t.replace(/[.\s]+$/, '')) + '.' : ''; }

    /* ======================= CV — academic format (like the attached sample) ======================= */
    if (d.doc === 'cv') {
      var hide = function (k) { return d.hidden[k]; };
      var S = function (title, body) { return body ? '<section class="ac-sec"><h2>' + esc(title) + '</h2>' + body + '</section>' : ''; };
      var ol = function (items) { items = items.filter(Boolean); return items.length ? '<ol class="ac-ol">' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>' : ''; };
      var dl = function (rows) { rows = rows.filter(function (r) { return r[1]; }); return rows.length ? '<div class="ac-dl">' + rows.map(function (r) { return '<div class="ac-row"><span class="ac-when">' + r[0] + '</span><div class="ac-what">' + r[1] + '</div></div>'; }).join('') + '</div>' : ''; };
      var nm = (p.prefix ? esc(p.prefix) + ' ' : '') + (p.name ? esc(/^[\x00-\x7F]*$/.test(p.name) ? p.name.toUpperCase() : p.name) : (pv ? '<span class="ph">' + (th ? 'ชื่อ นามสกุล' : 'YOUR NAME') + '</span>' : ''));
      var addr = p.address || p.location;
      var contactLine = [p.phone ? esc(p.phone) : '', p.email ? esc(L.email) + ': ' + esc(p.email) : ''].filter(Boolean).join('&nbsp;&nbsp;');
      var cur = arr('exp').filter(function (e) { return e.current && (e.title || e.org); });
      var langLine = arr('langs').filter(function (l) { return l.name; }).map(function (l) { return esc(l.name) + (lvl(l.level) ? ' (' + esc(lvl(l.level)) + ')' : ''); }).join(', ');
      var skillItems = arr('skills').filter(function (g) { return g.items; }).map(function (g) { return (g.group ? '<strong>' + esc(g.group) + ':</strong> ' : '') + esc(g.items); });
      if (langLine) skillItems.push('<strong>' + esc(L.cvLang) + ':</strong> ' + langLine);
      return '<header class="ac-top">' + (d.showPhoto && d.photo ? '<img class="ac-photo" src="' + d.photo + '" alt="">' : '') +
          '<div class="ac-id"><p class="ac-name">' + nm + '</p>' + (addr ? '<p>' + esc(addr) + '</p>' : (pv ? '<p class="ph">' + (th ? 'ที่อยู่' : 'Address, city, postcode, country') + '</p>' : '')) +
          (contactLine ? '<p>' + contactLine + '</p>' : '') + '</div></header>' +
        (hide('exp') ? '' : S(L.cvPos, ol(cur.map(function (e) { return sentence([e.title, e.org]); })))) +
        (hide('edu') ? '' : S(L.edu, dl(arr('edu').map(function (e) { return [[yr(e.start), e.current ? L.present.toLowerCase() : yr(e.end)].filter(Boolean).join(' – '), sentence([e.degree, e.school, e.location])]; })))) +
        S(L.cvDept, p.affiliation ? '<p class="ac-para">' + esc(p.affiliation).replace(/\n/g, '<br>') + '</p>' : '') +
        S(L.cvMember, lines(p.membership).length ? '<p class="ac-para">' + lines(p.membership).map(esc).join('<br>') + '</p>' : '') +
        (hide('exp') ? '' : S(L.cvExp, dl(arr('exp').map(function (e) {
          var when = [monLong(e.start), e.current ? L.present.toLowerCase() : monLong(e.end)].filter(Boolean).join(' – ');
          var desc = lines(e.bullets).map(esc).join(' ');
          return [when ? when + ':' : '', '<p class="ac-role">' + sentence([e.title, e.org, e.location]) + '</p>' + (desc ? '<p class="ac-desc">' + desc + '</p>' : '')];
        })))) +
        (hide('projects') ? '' : S(L.cvProj, ol(arr('projects').filter(function (x) { return x.name; }).map(function (x) {
          return sentence([x.name + (x.role ? ' (' + x.role + ')' : ''), x.org]).replace(/\.$/, '') + (x.status ? '. (' + esc(x.status) + ')' : '.');
        })))) +
        (hide('pubs') ? '' : S(L.cvPub, ol(arr('pubs').filter(function (x) { return x.citation; }).map(function (x) { return esc(x.citation.trim()); })))) +
        (hide('certs') ? '' : S(L.cvCert, dl(arr('certs').filter(function (x) { return x.name; }).map(function (x) { return [x.date ? monLong(x.date) + ':' : '', esc([x.name, x.issuer].filter(Boolean).join(', '))]; })))) +
        (hide('skills') && hide('langs') ? '' : S(L.cvSkills, ol(skillItems))) +
        (hide('awards') ? '' : S(L.cvAwards, ol(arr('awards').filter(function (x) { return x.name; }).map(function (x) { return sentence([x.name, x.by, x.date ? yr(x.date) : '']); })))) +
        S(L.cvInterest, ol(lines(p.interests).map(esc)));
    }

    /* ======================= Resume — Executive (navy sidebar, like the second sample) ======================= */
    if (d.tpl === 'exec') {
      var exSec = function (title, body, cls) { return body ? '<section class="ex-sec ' + (cls || '') + '"><h2>' + esc(title) + '</h2>' + body + '</section>' : ''; };
      var ul = function (items) { items = items.filter(Boolean); return items.length ? '<ul class="ex-ul">' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : ''; };
      var side = (d.showPhoto && d.photo ? '<img class="ex-photo" src="' + d.photo + '" alt="">' : '') +
        exSec(L.contact, [p.location, opt.hideContact ? '' : p.phone, p.email, p.link, p.web].filter(Boolean).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('')) +
        (d.hidden.langs ? '' : exSec(L.langs, arr('langs').filter(function (l) { return l.name; }).map(function (l) { return '<p>' + esc(l.name) + (lvl(l.level) ? ' — ' + esc(lvl(l.level)) : '') + '</p>'; }).join(''))) +
        (d.hidden.skills ? '' : arr('skills').filter(function (g) { return g.items; }).map(function (g, i) {
          return exSec(g.group || (i ? L.exTools : L.exCore), ul(String(g.items).split(',').map(function (x) { return x.trim() ? esc(x.trim()) : ''; })));
        }).join('')) +
        (d.hidden.edu ? '' : exSec(L.edu, arr('edu').map(function (e) {
          return '<div class="ex-edu"><strong>' + esc(e.degree || '') + '</strong>' + (e.gpa ? '<span>' + esc(e.gpa) + '</span>' : '') +
            '<span>' + esc([e.school, e.current ? L.present : yr(e.end)].filter(Boolean).join(', ')) + '</span>' + (lines(e.bullets).length ? '<small>' + lines(e.bullets).map(esc).join(' ') + '</small>' : '') + '</div>';
        }).join('')));
      var curRole = arr('exp').filter(function (e) { return e.current; })[0];
      var mainS = '<h1 class="ex-name">' + ph(p.name ? (/^[\x00-\x7F]*$/.test(p.name) ? p.name.toUpperCase() : p.name) : '', th ? 'ชื่อ นามสกุล' : 'YOUR NAME') + '</h1>' +
        (p.headline || pv ? '<p class="ex-head">' + ph(p.headline, th ? 'สายงาน' : 'PROFESSIONAL HEADLINE') + '</p>' : '') +
        (curRole && curRole.title ? '<p class="ex-sub">' + esc(curRole.title) + '</p>' : '') +
        (d.hidden.summary ? '' : exSec(L.exProfile, p.summary ? '<p class="ex-just">' + esc(p.summary).replace(/\n/g, '<br>') + '</p>' : '')) +
        (d.hidden.comp ? '' : exSec(L.comp, ul(arr('comp').filter(function (c) { return c.title || c.desc; }).map(function (c) { return '<strong>' + esc(c.title || '') + '</strong> ' + esc(c.desc || ''); })))) +
        (d.hidden.exp ? '' : exSec(L.exExp, arr('exp').map(function (e) {
          return '<div class="ex-job"><h3>' + esc([e.title, e.org].filter(Boolean).join(', ')) + '</h3><p class="ex-date">' + range(e) + '</p>' + bullets(e.bullets) + '</div>';
        }).join(''))) +
        (d.hidden.projects ? '' : exSec(L.projects, arr('projects').filter(function (x) { return x.name; }).map(function (x) {
          return '<div class="ex-job"><h3>' + esc(x.name) + (x.role ? ' — ' + esc(x.role) : '') + '</h3><p class="ex-date">' + [range(x), esc(x.status || '')].filter(Boolean).join(' · ') + '</p>' + bullets(x.bullets) + '</div>';
        }).join(''))) +
        (d.hidden.certs ? '' : exSec(L.exCert, ul(arr('certs').filter(function (c) { return c.name; }).map(function (c) { return '<strong>' + esc(c.name) + '</strong>' + (c.issuer ? ' (' + esc(c.issuer) + ')' : '') + (c.date ? ', ' + monLong(c.date) : ''); })))) +
        (d.hidden.pubs ? '' : exSec(L.pubs, ul(arr('pubs').filter(function (x) { return x.citation; }).map(function (x) { return esc(x.citation); })))) +
        (d.hidden.awards ? '' : exSec(L.awards, ul(arr('awards').filter(function (x) { return x.name; }).map(function (x) { return '<strong>' + esc(x.name) + '</strong>' + [x.by, x.date ? yr(x.date) : ''].filter(Boolean).map(function (y) { return ', ' + esc(y); }).join(''); })))) +
        (d.hidden.act ? '' : exSec(L.act, ul(arr('act').filter(function (x) { return x.title; }).map(function (x) { return '<strong>' + esc(x.title) + '</strong>' + (x.org ? ', ' + esc(x.org) : '') + (range(x) ? ' (' + range(x) + ')' : ''); }))));
      return '<div class="ex"><aside class="ex-side">' + side + '</aside><div class="ex-main">' + mainS + '</div></div>';
    }

    var contacts = [p.email, opt.hideContact ? '' : p.phone, p.location, p.link, p.web].filter(Boolean).map(esc);
    if (opt.hideContact) contacts = [p.location, p.link, p.web].filter(Boolean).map(esc);
    var photo = d.showPhoto && d.photo ? '<img class="cv-photo" src="' + d.photo + '" alt="">' : '';
    var nameH = '<h1 class="cv-name">' + ph(p.name, th ? 'ชื่อ นามสกุล' : 'Your Name') + '</h1>' +
      (p.headline || pv ? '<p class="cv-headline">' + ph(p.headline, th ? 'ตำแหน่ง / สายงาน' : 'Professional headline') + '</p>' : '');

    if (d.tpl === 'twocol') {
      var ASIDE = ['skills', 'langs', 'certs'];
      var ct = [[p.email], [opt.hideContact ? '' : p.phone], [p.location], [p.link], [p.web]].map(function (x) { return x[0]; }).filter(Boolean);
      return '<header class="cv-top">' + photo + '<div class="cv-id">' + nameH + '</div></header>' +
        '<div class="cv-cols"><aside class="cv-aside">' +
          (ct.length ? '<section class="cv-sec"><h2>' + L.contact + '</h2><div class="ct-list">' + ct.map(function (c) { return '<p>' + esc(c) + '</p>'; }).join('') + '</div></section>' : '') +
          d.order.filter(function (k) { return ASIDE.indexOf(k) >= 0; }).map(sec).join('') +
        '</aside><div class="cv-main">' + d.order.filter(function (k) { return ASIDE.indexOf(k) < 0; }).map(sec).join('') + '</div></div>';
    }
    return '<header class="cv-top"><div class="cv-id">' + nameH +
        (contacts.length ? '<p class="cv-contact">' + contacts.join('<span class="sep">|</span>') + '</p>' : (pv ? '<p class="cv-contact ph">email | phone | city, country | linkedin.com/in/you</p>' : '')) +
      '</div>' + photo + '</header>' +
      d.order.map(sec).join('');
  }
  window.RubyRenderCV = renderCV;

  /* ================================================================== PORTFOLIO (web view of the CV data) */
  /* ================================================================== BUSINESS CARD (portfolio.html) */
  function initCard() {
    var W = 1063, H = 650;                         // 90 × 55 mm at 300 dpi
    var s0 = session() || {}, key = 'ruby.card.' + (s0.uid || 'local');
    var SITE = 'https://conworkco.github.io/Rubytious-Website/';
    var base = { name: s0.name || '', name2: '', nick: '', position: s0.position || '', department: s0.department || '', phone: '', email: s0.email || '', line: '', web: '' };
    var data = Object.assign({}, base, store(key) || {}), style = (store(key + '.style') || 'ivory');
    var qrMode = store(key + '.qr') || 'site', publicId = '', qrLib = null;
    function qrUrl() { return qrMode === 'member' && publicId ? SITE + 'member.html?id=' + encodeURIComponent(publicId) : SITE; }
    function loadQr() {
      if (window.qrcode) return Promise.resolve(window.qrcode);
      if (qrLib) return qrLib;
      qrLib = new Promise(function (resolve, reject) {
        var sc = document.createElement('script');
        sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
        sc.onload = function () { resolve(window.qrcode); }; sc.onerror = reject;
        document.head.appendChild(sc);
      });
      return qrLib;
    }
    function drawQr(g, text, x, y, size) {
      if (!window.qrcode) return false;
      var q = window.qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), cell = Math.floor(size / (n + 2)), pad = Math.round((size - cell * n) / 2);
      g.fillStyle = '#fff'; g.fillRect(x, y, size, size);
      g.fillStyle = '#292526';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x + pad + c * cell, y + pad + r * cell, cell, cell);
      return true;
    }
    var logo = new Image(), mark = new Image(), ready = 0;
    logo.src = '../assets/img/rubytious-logo.png?v=20261210f'; mark.src = '../assets/img/rubytious-mark.png?v=20261210f';
    var HEAD = '"Plus Jakarta Sans","IBM Plex Sans Thai",sans-serif', BODY = '"Inter","IBM Plex Sans Thai",sans-serif';

    function tinted(img, color) {                // logo recoloured (white logo on the ruby card)
      var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      var g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
      return c;
    }
    function fit(g, text, font, maxW, size, min) {
      var sz = size; do { g.font = font.replace('{s}', sz); if (g.measureText(text).width <= maxW) break; sz -= 2; } while (sz > min);
      return sz;
    }
    /* ---- geometric card design (Rubytious colours): diagonal bands, thin lines, soft rose glass ---- */
    var RUBY = '#B9232B', DEEP = '#6D1720', ROSE = '#F7DCD6', INK = '#292526';
    function poly(g, pts, fill, alpha) {
      g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.fillStyle = fill; g.beginPath();
      pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      g.closePath(); g.fill(); g.restore();
    }
    function strokePoly(g, pts, color, alpha, w, close) {
      g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w || 2.5; g.lineJoin = 'round'; g.beginPath();
      pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      if (close) g.closePath();
      g.stroke(); g.restore();
    }
    function grad(g, x0, y0, x1, y1, c0, c1) { var gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
    function spaced(g, text, x, y, spacing, align) {       // letter-spaced text (works in every browser)
      var w = 0, chars = String(text).split('');
      chars.forEach(function (c) { w += g.measureText(c).width + spacing; }); w -= spacing;
      var cx = align === 'center' ? x - w / 2 : x;
      chars.forEach(function (c) { g.fillText(c, cx, y); cx += g.measureText(c).width + spacing; });
    }
    function latin(t) { return /^[\x00-\x7F]*$/.test(t || ''); }
    var TITLES = { CEO: 'Chief Executive Officer', CTO: 'Chief Technology Officer', CFO: 'Chief Financial Officer', CMO: 'Chief Marketing Officer',
      CDO: 'Chief Design Officer', COO: 'Chief Operating Officer', CPO: 'Chief Product Officer', CHRO: 'Chief Human Resources Officer', OPS: 'Operations Team' };
    function fullTitle(t) { var k = String(t || '').trim().toUpperCase(); return TITLES[k] || t; }

    function drawFront() {
      var g = $('#bc-front').getContext('2d');
      g.clearRect(0, 0, W, H); g.textAlign = 'left';
      if (style === 'ruby') {
        g.fillStyle = grad(g, 0, 0, W, H, '#C42B33', '#6D1720'); g.fillRect(0, 0, W, H);
        poly(g, [[0, 250], [360, 120], [420, 175], [0, 380]], '#fff', .08);
        poly(g, [[W - 170, 110], [W, 70], [W, 560], [W - 240, 600]], '#fff', .07);
        strokePoly(g, [[30, 150], [360, 80]], '#fff', .25, 2.5);
        strokePoly(g, [[0, 420], [300, 60]], '#fff', .18, 2.5);
        poly(g, [[0, H * .84], [W, H * .7], [W, H], [0, H]], '#000', .16);
      } else {
        g.fillStyle = '#FFFDFA'; g.fillRect(0, 0, W, H);
        // soft rose glass, top left + right
        poly(g, [[0, 250], [360, 120], [420, 175], [0, 400]], grad(g, 0, 250, 420, 175, 'rgba(247,220,214,.9)', 'rgba(247,220,214,.25)'));
        poly(g, [[W - 170, 120], [W, 80], [W, 560], [W - 250, 600]], grad(g, W - 250, 100, W, 560, 'rgba(232,164,170,.18)', 'rgba(232,164,170,.45)'));
        // thin ruby lines
        strokePoly(g, [[30, 150], [360, 80]], RUBY, .35, 2.5);
        strokePoly(g, [[0, 430], [300, 60]], RUBY, .22, 2.5);
        strokePoly(g, [[W - 250, 600], [W - 170, 120], [W, 100]], RUBY, .32, 2.5);
        strokePoly(g, [[W - 330, H * .72], [W - 40, H * .66], [W - 80, H]], RUBY, .28, 2.5);
        // ruby band along the bottom
        poly(g, [[0, H * .82], [W, H * .68], [W, H], [0, H]], grad(g, 0, H, W, H * .7, '#D8434A', RUBY), .92);
        poly(g, [[W * .72, H * .72], [W, H * .66], [W, H], [W * .8, H]], DEEP, .35);
        poly(g, [[0, H * .9], [W * .45, H * .82], [W * .5, H], [0, H]], '#fff', .08);
      }
      if (logo.naturalWidth) {
        var lh = 250, lw = lh * logo.naturalWidth / logo.naturalHeight;
        g.drawImage(style === 'ruby' ? tinted(logo, '#FFFCF5') : logo, (W - lw) / 2, 70, lw, lh);
      }
      g.font = 'italic 500 27px ' + BODY; g.fillStyle = style === 'ruby' ? 'rgba(255,252,245,.85)' : '#7A7072';
      spaced(g, 'IDEAS INTO PRODUCTS', W / 2, 372, 5, 'center');
    }
    function icon(g, kind, x, y) {
      g.save(); g.fillStyle = '#E58E94'; g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 2.8; g.lineJoin = 'round'; g.lineCap = 'round';
      if (kind === 'phone') { g.beginPath(); g.roundRect ? g.roundRect(x - 6.5, y - 11, 13, 22, 3) : g.rect(x - 6.5, y - 11, 13, 22); g.stroke(); g.beginPath(); g.arc(x, y + 6.5, 1.5, 0, 7); g.fill(); }
      if (kind === 'email') { g.strokeRect(x - 11, y - 8, 22, 16); g.beginPath(); g.moveTo(x - 11, y - 7); g.lineTo(x, y + 2); g.lineTo(x + 11, y - 7); g.stroke(); }
      if (kind === 'line') { g.beginPath(); g.ellipse(x, y - 1, 11, 8, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - 3, y + 6.5); g.lineTo(x - 5, y + 11); g.lineTo(x + 1, y + 7); g.fill(); }
      if (kind === 'web') { g.beginPath(); g.arc(x, y, 10.5, 0, 7); g.moveTo(x - 10.5, y); g.lineTo(x + 10.5, y); g.stroke(); g.beginPath(); g.ellipse(x, y, 4.6, 10.5, 0, 0, 7); g.stroke(); }
      g.restore();
    }
    function drawBack() {
      var g = $('#bc-back').getContext('2d');
      g.clearRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillStyle = '#FFFDFA'; g.fillRect(0, 0, W, H);
      // diagonal shapes on the right (like the reference), in ruby / rose
      poly(g, [[W * .7, 0], [W, 0], [W, H * .62]], grad(g, W * .7, 0, W, H * .6, 'rgba(247,220,214,.85)', 'rgba(247,220,214,.2)'));
      poly(g, [[W * .55, 0], [W * .64, 0], [W * .8, H], [W * .7, H]], grad(g, W * .55, 0, W * .8, H, '#D8434A', RUBY), .82);
      poly(g, [[W * .66, 0], [W * .7, 0], [W * .9, H], [W * .86, H]], RUBY, .28);
      poly(g, [[W * .5, H * .12], [W * .55, H * .1], [W * .6, H * .5], [W * .55, H * .55]], 'rgba(232,164,170,.45)');
      strokePoly(g, [[W * .6, 0], [W * .76, H]], DEEP, .5, 2.5);
      strokePoly(g, [[W * .74, 0], [W, H * .42]], RUBY, .35, 2.5);
      strokePoly(g, [[W * .82, H], [W * .95, H * .55], [W, H * .5]], RUBY, .3, 2.5);
      var x = 80, maxW = W * .5 - x;
      // name block
      var nameTxt = latin(data.name) ? String(data.name || '').toUpperCase() : (data.name || '');
      g.fillStyle = DEEP;
      var nsz = fit(g, nameTxt || ' ', '800 {s}px ' + HEAD, maxW, 58, 32); g.font = '800 ' + nsz + 'px ' + HEAD;
      if (latin(nameTxt)) spaced(g, nameTxt, x, 150, 2); else g.fillText(nameTxt, x, 150);
      var y = 150;
      if (data.name2) { y += 38; g.font = '600 ' + fit(g, data.name2, '600 {s}px ' + BODY, maxW, 26, 16) + 'px ' + BODY; g.fillStyle = '#5E5557'; g.fillText(data.name2 + (data.nick ? '  (' + data.nick + ')' : ''), x, y); }
      else if (data.nick) { y += 38; g.font = '500 26px ' + BODY; g.fillStyle = '#7A7072'; g.fillText('(' + data.nick + ')', x, y); }
      if (data.position) {
        y += 44; var pos = latin(data.position) ? data.position.toUpperCase() : data.position;
        g.font = 'italic 500 ' + fit(g, pos, 'italic 500 {s}px ' + BODY, maxW, 28, 18) + 'px ' + BODY; g.fillStyle = INK;
        if (latin(pos)) spaced(g, pos, x, y, 2); else g.fillText(pos, x, y);
      }
      // contacts
      var rows = [['phone', data.phone], ['email', data.email], ['line', data.line ? 'LINE: ' + data.line.replace(/^LINE:\s*/i, '') : ''], ['web', data.web]].filter(function (r) { return r[1]; });
      var step = rows.length > 3 ? 58 : 68, cy = H - 70 - (rows.length - 1) * step;
      rows.forEach(function (r) {
        icon(g, r[0], x + 22, cy);
        g.font = '700 ' + fit(g, r[1], '700 {s}px ' + BODY, maxW - 60, 23, 15) + 'px ' + BODY; g.fillStyle = INK;
        g.fillText(r[1], x + 62, cy + 8);
        cy += step;
      });
      // QR code (white tile) or the Rubytious mark
      if (qrMode !== 'none') {
        var qs = 170, qx = W - qs - 46, qy = H - qs - 46;
        g.save(); g.shadowColor = 'rgba(41,37,38,.18)'; g.shadowBlur = 16; g.fillStyle = '#fff';
        g.fillRect(qx - 12, qy - 12, qs + 24, qs + 24); g.restore();
        if (!drawQr(g, qrUrl(), qx, qy, qs)) { g.fillStyle = '#F1E8DD'; g.fillRect(qx, qy, qs, qs); }
      } else if (mark.naturalWidth) {
        var m = 150; g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(W - 46 - m / 2, H - 46 - m / 2, m / 2 + 14, 0, 7); g.fill(); g.restore();
        g.drawImage(mark, W - 46 - m, H - 46 - m, m, m);
      }
    }
    function draw() { drawFront(); drawBack(); }
    function paintForm() {
      $$('[data-bc]').forEach(function (i) { i.value = data[i.getAttribute('data-bc')] || ''; });
      $$('.bc-qr [data-qr]').forEach(function (b) {
        var on = b.getAttribute('data-qr') === qrMode; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
        if (b.getAttribute('data-qr') === 'member') { b.disabled = !publicId; b.title = publicId ? '' : RubyPrefs.t('Ask an administrator to link your website card first.'); }
      });
      $('#bc-qr-url').textContent = qrMode === 'none' ? '' : qrUrl();
      $$('.bc-style [data-style]').forEach(function (b) { var on = b.getAttribute('data-style') === style; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    }
    var cardTimer = null;
    function save() {
      store(key, data); store(key + '.style', style); store(key + '.qr', qrMode);
      clearTimeout(cardTimer);
      cardTimer = setTimeout(function () {
        if (window.RubyAuth && window.RubyAuth.saveUserState) window.RubyAuth.saveUserState({ card: data, cardStyle: style, cardQr: qrMode }).catch(function (e) { if (window.console) console.warn('[Rubytious] card save:', e && e.code, e); });
      }, 800);
    }
    function png(canvas, side) {
      var a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = ((data.name || 'business-card').trim().replace(/\s+/g, '_')) + '_card_' + side + '.png';
      document.body.appendChild(a); a.click(); a.remove();
    }

    $$('[data-bc]').forEach(function (i) { i.addEventListener('input', function () { data[i.getAttribute('data-bc')] = i.value; save(); draw(); }); });
    $('.bc-qr').addEventListener('click', function (e) { var b = e.target.closest('[data-qr]'); if (!b || b.disabled) return; qrMode = b.getAttribute('data-qr'); save(); paintForm(); drawBack(); });
    loadQr().then(drawBack, function () { if (window.console) console.warn('[Rubytious] QR library could not load'); });
    $('.bc-style').addEventListener('click', function (e) { var b = e.target.closest('[data-style]'); if (!b) return; style = b.getAttribute('data-style'); save(); paintForm(); drawFront(); });
    var flip = $('#bc-flip');
    function side(back) { flip.classList.toggle('is-back', back); flip.setAttribute('aria-pressed', String(back)); $$('.bc-thumb').forEach(function (t) { t.classList.toggle('on', (t.getAttribute('data-side') === 'back') === back); }); }
    flip.addEventListener('click', function () { side(!flip.classList.contains('is-back')); });
    $$('.bc-thumb').forEach(function (t) { t.addEventListener('click', function () { side(t.getAttribute('data-side') === 'back'); }); });
    $('#bc-dl-front').addEventListener('click', function () { png($('#bc-front'), 'front'); });
    $('#bc-dl-back').addEventListener('click', function () { png($('#bc-back'), 'back'); });
    $('#bc-print').addEventListener('click', function () {
      $('#bc-print-front').src = $('#bc-front').toDataURL('image/png'); $('#bc-print-back').src = $('#bc-back').toDataURL('image/png');
      setTimeout(function () { window.print(); }, 100);
    });
    $('#bc-reset').addEventListener('click', function () { data = Object.assign({}, base); try { localStorage.removeItem(key); } catch (e) {} if (window.RubyAuth && window.RubyAuth.saveUserState) window.RubyAuth.saveUserState({ card: {} }).catch(function () {}); paintForm(); draw(); });

    paintForm();
    [logo, mark].forEach(function (im) { im.onload = draw; });
    var fonts = document.fonts ? Promise.all(['700 64px "Plus Jakarta Sans"', '650 32px "Plus Jakarta Sans"', '500 28px "Inter"', '700 64px "IBM Plex Sans Thai"', '500 28px "IBM Plex Sans Thai"'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    fonts.then(draw); draw();

    // fill the blanks from the profile and CV in Firestore (only fields the member hasn't changed here)
    if (window.RubyAuth && window.RubyAuth.cvLoad) {
      Promise.all([window.RubyAuth.loadProfile().catch(function () { return null; }), window.RubyAuth.cvLoad().catch(function () { return null; }),
        window.RubyAuth.userState ? window.RubyAuth.userState().catch(function () { return {}; }) : Promise.resolve({})]).then(function (r) {
        var st = r[2] || {};
        if (st.card && typeof st.card === 'object') {
          var keep = {}; Object.keys(st.card).forEach(function (k) { keep[k] = st.card[k]; });
          store(key, keep); data = Object.assign({}, base, keep);
        }
        if (st.cardStyle) { style = st.cardStyle; store(key + '.style', style); }
        if (st.cardQr) { qrMode = st.cardQr; store(key + '.qr', qrMode); }
        var pd = (r[0] && r[0].data) || {}, cv = (r[1] && r[1].cv) || {}, p = cv.p || {};
        publicId = pd.publicId || (r[1] && r[1].publicId) || '';
        var fresh = { name: p.name || pd.name || base.name, name2: '', line: '', nick: pd.nickname || '', position: fullTitle(pd.position || base.position), department: pd.department || base.department,
          phone: p.phone || pd.phone || '', email: p.email || pd.email || base.email, web: p.web || p.link || '' };
        base = fresh;
        var saved = store(key) || {};
        Object.keys(fresh).forEach(function (k) { if (!(k in saved)) data[k] = fresh[k]; });
        // a short title saved earlier ("CEO") becomes the full one
        if (saved.position) data.position = fullTitle(saved.position);
        paintForm(); draw();
      });
    }
  }

  /* ================================================================== ADMIN (Firestore: team_members, audit) */
  var GROUPS = [
    ['Attendance', [['attendance.own', 'Own attendance — check in/out, history'], ['attendance.team.view', 'View team attendance'], ['attendance.export', 'Export attendance reports']]],
    ['Company finance', [['finance.view', 'View financial overview & transactions'], ['finance.records.manage', 'Record and delete transactions']]],
    ['Professional profile', [['profile.own.edit', 'Edit own profile & CV'], ['profile.publish', 'Show CV items on the company website'], ['cv.share', 'Share own CV with teammates']]],
    ['Administration', [['announcements.post', 'Post announcements'], ['users.manage', 'Approve members, set roles and departments'], ['audit.view', 'View the audit log']]]
  ];
  var ROLE_BADGE = { admin: 'b-ruby', exec: 'b-info', finance: 'b-warn', member: 'b-mute' };
  function initAdmin() {
    var main = $('#admin-main'), tpl = $('#admin-template').innerHTML;
    var members = [], me = (session() || {});
    function paintMatrix() {
      if (!$('#mx-body')) return;
      $('#mx-body').innerHTML = GROUPS.map(function (g) {
        return '<tr><th colspan="5" scope="colgroup" style="background:var(--beige-2);font-size:12px;letter-spacing:.06em;text-transform:uppercase">' + esc(RubyPrefs.t(g[0])) + '</th></tr>' +
          g[1].map(function (p) {
            return '<tr><td>' + esc(RubyPrefs.t(p[1])) + '</td>' + DEFAULT_PERMS[p[0]].map(function (v) { return '<td>' + (v ? '<span class="badge b-ok" aria-label="Allowed">✓</span>' : '<span class="micro" aria-label="Not allowed">—</span>') + '</td>'; }).join('') + '</tr>';
          }).join('');
      }).join('');
    }
    var roleFilter = 'all', openDoc = '';
    var RB = { admin: 'b-ruby', exec: 'b-info', finance: 'b-warn', member: 'b-mute' };
    function deptList() {
      var seen = {}, out = [];
      DEPARTMENTS.concat(members.map(function (o) { return String(o.department || '').trim(); })).forEach(function (d) {
        var k = d.toLowerCase().replace(/\s+/g, ' ');
        if (d && !seen[k]) { seen[k] = 1; out.push(d); }
      });
      return out.sort(function (a, b) { return a.localeCompare(b); });
    }
    function deptSelect(id, cur) {
      cur = String(cur || '').trim();
      return '<select id="' + id + '" class="r-input" data-f="department" data-dept>' +
          '<option value="">' + esc(RubyPrefs.t('— Not set —')) + '</option>' +
          deptList().map(function (d) { return '<option value="' + esc(d) + '"' + (d === cur ? ' selected' : '') + ' data-no-i18n>' + esc(d) + '</option>'; }).join('') +
          '<option value="__new">' + esc(RubyPrefs.t('+ Add a new department…')) + '</option>' +
        '</select>' +
        '<input class="r-input dept-new" hidden maxlength="60" placeholder="' + esc(RubyPrefs.t('New department name')) + '" aria-label="' + esc(RubyPrefs.t('New department name')) + '" data-no-i18n>';
    }
    function cardHTML(m, pending) {
      var self = m.docId === me.uid || m.email === me.email, r = m.role || 'member';
      var opt = ROLE_KEYS.map(function (k) { return '<option value="' + k + '"' + (r === k ? ' selected' : '') + '>' + esc(RubyPrefs.t(ROLES[k])) + '</option>'; }).join('');
      var boss = members.filter(function (o) { return o.docId === m.reportsTo; })[0];
      var open = pending || openDoc === m.docId;
      var f = function (id, label, ctl) { return '<div class="field"><label class="label" for="' + id + '">' + esc(RubyPrefs.t(label)) + '</label>' + ctl + '</div>'; };
      var idp = 'm-' + esc(m.docId);
      return '<article class="tm-card' + (open ? ' open' : '') + (pending ? ' is-pending' : '') + '" data-doc="' + esc(m.docId) + '">' +
        '<div class="tm-row">' + avatarHTML(m.name || m.email, m.photo, 'tm-av') +
          '<div class="tm-who" data-no-i18n><strong>' + esc(m.name || '—') + (self ? ' <em>' + esc(RubyPrefs.t('You')) + '</em>' : '') + '</strong><span>' + esc(m.email || '') + '</span></div>' +
          '<div class="tm-tags">' +
            (pending ? '<span class="badge b-warn">' + esc(RubyPrefs.t('Waiting for approval')) + '</span>' : '<span class="badge ' + RB[r] + '">' + esc(RubyPrefs.t(ROLES[r])) + '</span>') +
            (m.position ? '<span class="tm-tag" data-no-i18n>' + esc(m.position) + '</span>' : '') +
            (m.department ? '<span class="tm-tag" data-no-i18n>' + esc(m.department) + '</span>' : '') +
            (boss ? '<span class="tm-tag tm-tag-soft" data-no-i18n>↑ ' + esc(boss.name || boss.email) + '</span>' : '') +
            (m.publicId ? '<span class="tm-tag tm-tag-web" data-no-i18n>🌐 ' + esc(m.publicId) + '</span>' : '') +
          '</div>' +
          (pending ? '' : '<button type="button" class="btn btn-ghost btn-sm tm-edit" data-toggle aria-expanded="' + open + '">' + esc(RubyPrefs.t(open ? 'Close' : 'Edit')) + '</button>') +
        '</div>' +
        '<div class="tm-editor"' + (open ? '' : ' hidden') + '>' +
          '<div class="tm-grid">' +
            f(idp + '-pos', 'Position', '<input id="' + idp + '-pos" class="r-input" data-f="position" list="pos-list" value="' + esc(m.position || '') + '" data-no-i18n>') +
            f(idp + '-dep', 'Department', deptSelect(idp + '-dep', m.department)) +
            f(idp + '-role', 'Role', '<select id="' + idp + '-role" class="r-input" data-f="role"' + (self ? ' disabled title="' + esc(RubyPrefs.t('You can’t change your own role')) + '"' : '') + '>' + opt + '</select>') +
            f(idp + '-boss', 'Reports to', '<select id="' + idp + '-boss" class="r-input" data-f="reportsTo" data-no-i18n><option value="">—</option>' +
              members.filter(function (o) { return o.docId !== m.docId && o.active === true; }).map(function (o) {
                return '<option value="' + esc(o.docId) + '"' + (m.reportsTo === o.docId ? ' selected' : '') + '>' + esc(o.name || o.email) + '</option>';
              }).join('') + '</select>') +
            f(idp + '-web', 'Website card', '<input id="' + idp + '-web" class="r-input" data-f="publicId" value="' + esc(m.publicId || '') + '" placeholder="ceo, cto, ops-1 …" data-no-i18n>') +
          '</div>' +
          '<div class="tm-actions">' +
            '<label class="switch"><input type="checkbox" data-f="active"' + (m.active === true || pending ? ' checked' : '') + (self ? ' disabled' : '') + '><span class="sw" aria-hidden="true"></span> ' + esc(RubyPrefs.t('Active')) + '</label>' +
            '<span style="flex:1"></span>' +
            (pending ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-toggle>' + esc(RubyPrefs.t('Cancel')) + '</button>') +
            '<button type="button" class="btn btn-primary btn-sm" data-save-mem' + (pending ? '' : ' disabled') + '>' + esc(RubyPrefs.t(pending ? 'Approve' : 'Save')) + '</button>' +
          '</div>' +
        '</div></article>';
    }
    function paintMembers() {
      var pending = members.filter(function (m) { return m.active !== true; });
      var active = members.filter(function (m) { return m.active === true; });
      var t = ($('#tm-q').value || '').trim().toLowerCase();
      var shown = active.filter(function (m) {
        return (roleFilter === 'all' || (m.role || 'member') === roleFilter) &&
          (!t || [m.name, m.email, m.position, m.department, m.publicId].join(' ').toLowerCase().indexOf(t) > -1);
      });
      $('#tm-stats').innerHTML = [[members.length, 'accounts'], [active.length, 'active'], [pending.length, 'waiting'], [active.filter(function (m) { return m.role === 'admin'; }).length, 'admins']]
        .map(function (x, i) { return '<span class="org-stat' + (i === 2 && x[0] ? ' warn' : '') + '"><b>' + x[0] + '</b>' + esc(RubyPrefs.t(x[1])) + '</span>'; }).join('');
      $('#pending-count').textContent = pending.length;
      $('#pending-wrap').hidden = !pending.length;
      $('#pending-body').innerHTML = pending.map(function (m) { return cardHTML(m, true); }).join('');
      $('#mem-count').textContent = shown.length;
      if (!$('#pos-list')) { var dl = document.createElement('datalist'); dl.id = 'pos-list'; dl.innerHTML = POSITIONS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join(''); main.appendChild(dl); }
      $('#mem-body').innerHTML = shown.map(function (m) { return cardHTML(m, false); }).join('') || '<p class="small tm-empty">' + esc(RubyPrefs.t('No members match.')) + '</p>';
      $$('[data-rf]').forEach(function (bt) { var on = bt.getAttribute('data-rf') === roleFilter; bt.classList.toggle('on', on); bt.setAttribute('aria-pressed', String(on)); });
    }
    function loadMembers() {
      window.RubyAuth.members().then(function (list) {
        members = list.sort(function (a, b) { return String(a.name || a.email).localeCompare(String(b.name || b.email)); });
        paintMembers();
      }, function (e) {
        $('#mem-err').hidden = false;
        $('#mem-err').textContent = RubyPrefs.t(e && e.code === 'permission-denied' ? 'The database refused access. Your role in team_members must be admin.' : 'Could not load members. Please try again.');
      });
    }
    function loadAudit() {
      window.RubyAuth.auditList().then(function (list) {
        var colors = { Roles: 'b-ruby', Members: 'b-ruby', Finance: 'b-warn', Attendance: 'b-info', Announcements: 'b-ok' };
        $('#log-list').innerHTML = list.map(function (l) {
          var t = l.at ? l.at.toLocaleDateString(RubyPrefs.locale(), { day: 'numeric', month: 'short' }) + ' ' + hm(l.at.getTime()) : '—';
          return '<div class="log"><span class="mono" style="color:var(--ink-3);flex:none;width:92px">' + esc(t) + '</span><span style="flex:1" data-no-i18n><strong>' + esc(l.byName) + '</strong> ' + esc(l.what) + '</span><span class="badge ' + (colors[l.area] || 'b-mute') + '">' + esc(RubyPrefs.t(l.area)) + '</span></div>';
        }).join('') || '<p class="small" style="margin:0">' + esc(RubyPrefs.t('Nothing recorded yet.')) + '</p>';
      }, function () { $('#log-list').innerHTML = '<p class="small" style="margin:0">' + esc(RubyPrefs.t('Could not load the audit log.')) + '</p>'; });
    }
    function bind() {
      main.addEventListener('input', function (e) {
        if (e.target.id === 'tm-q') { paintMembers(); return; }
        var tr = e.target.closest('[data-doc]'); if (tr) $('[data-save-mem]', tr).disabled = false;
      });
      main.addEventListener('change', function (e) {
        var tr = e.target.closest('[data-doc]'); if (tr) $('[data-save-mem]', tr).disabled = false;
        var sel = e.target.closest('[data-dept]');
        if (sel && sel.value === '__new') {   // swap the list for a text box; the text box is what gets saved
          var box = sel.nextElementSibling;
          sel.removeAttribute('data-f'); sel.hidden = true;
          box.setAttribute('data-f', 'department'); box.hidden = false; box.focus();
        }
      });
      main.addEventListener('click', function (e) {
        var rf = e.target.closest('[data-rf]'); if (rf) { roleFilter = rf.getAttribute('data-rf'); paintMembers(); return; }
        var tg = e.target.closest('[data-toggle]');
        if (tg) { var c = tg.closest('[data-doc]'), id0 = c.getAttribute('data-doc'); openDoc = openDoc === id0 ? '' : id0; paintMembers(); var again = $('[data-doc="' + id0 + '"] ' + (openDoc ? 'input,select' : '[data-toggle]'), main); if (again) again.focus(); return; }
        var b = e.target.closest('[data-save-mem]'); if (!b) return;
        var tr = b.closest('[data-doc]'), id = tr.getAttribute('data-doc');
        var m = members.filter(function (x) { return x.docId === id; })[0] || {};
        var f = {}; $$('[data-f]', tr).forEach(function (i) { f[i.getAttribute('data-f')] = i.type === 'checkbox' ? i.checked : i.value; });
        // a typed department that differs only in capitals or spaces uses the existing spelling
        f.department = String(f.department || '').replace(/\s+/g, ' ').trim();
        deptList().forEach(function (d) { if (d.toLowerCase() === f.department.toLowerCase()) f.department = d; });
        b.disabled = true; b.textContent = RubyPrefs.t('Saving…');
        window.RubyAuth.memberUpdate(id, f).then(function () {
          var changes = [];
          if ((m.role || 'member') !== f.role) changes.push('role → ' + f.role);
          if ((m.active === true) !== f.active) changes.push(f.active ? 'approved / activated' : 'deactivated');
          ['position', 'department', 'publicId', 'reportsTo'].forEach(function (k) { if (String(m[k] || '') !== String(f[k] || '').trim()) changes.push(k + ' → ' + (String(f[k] || '').trim() || '—')); });
          audit('updated ' + (m.name || m.email) + ': ' + (changes.join(', ') || 'no change'), changes.some(function (c) { return c.indexOf('role') === 0; }) ? 'Roles' : 'Members');
          openDoc = ''; loadMembers(); loadAudit();
        }, function (err) {
          b.disabled = false; b.textContent = RubyPrefs.t('Save');
          alert(RubyPrefs.t('Could not save. Check that your role is admin and the Firestore rules are published.'));
          if (window.console) console.warn('[Rubytious] member update:', err && err.code, err);
        });
      });
      $('#copy-signup').addEventListener('click', function () {
        var link = new URL('signup.html', location.href).href, btn = this;
        (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { btn.textContent = RubyPrefs.t('Copied'); }, function () { prompt('Sign-up link', link); });
      });
    }
    function paint() {
      if (!can('users.manage')) { deny(main, 'users.manage'); return; }
      main.innerHTML = tpl;
      paintMatrix();
      if (!window.RubyAuth || !window.RubyAuth.members) { $('#mem-err').hidden = false; $('#mem-err').textContent = RubyPrefs.t('Could not load Firebase. Reload the page.'); return; }
      bind(); loadMembers(); loadAudit();
      if (location.hash) { var t = $(location.hash); if (t) t.scrollIntoView(); }
    }
    paint();
  }

  /* ================================================================== MY PROFILE (Firebase) */
  var PROFILE_ERR = {
    'permission-denied': 'Firestore rules do not allow this. Check the rules for team_members.',
    'ruby/no-profile': 'There is no team_members profile with your sign-in email yet.',
    'ruby/inactive': 'This profile is not active.',
    'ruby/signed-out': 'You are signed out. Please sign in again.',
    unavailable: 'No connection. Check your internet and try again.',
    other: 'Something went wrong. Please try again.'
  };
  function fmtDate(v) {
    if (!v) return '—';
    var d = v.toDate ? v.toDate() : (v instanceof Date ? v : new Date(v));
    if (isNaN(d)) return '—';
    return d.toLocaleDateString(RubyPrefs.locale(), { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + hm(d.getTime());
  }

  function initProfile() {
    var form = $('#profile-form'), msg = $('#pf-msg'), saveBtn = $('#pf-save'), resetBtn = $('#pf-reset');
    var loading = $('#pf-loading'), body = $('#pf-body'), errBox = $('#pf-error');
    var original = {};

    function fields() { return $$('[data-f]', form); }
    function values() { var o = {}; fields().forEach(function (i) { o[i.getAttribute('data-f')] = i.value.trim(); }); return o; }
    function isDirty() { var v = values(); return Object.keys(v).some(function (k) { return v[k] !== (original[k] || ''); }); }
    function setMsg(text, kind) { msg.textContent = text || ''; msg.className = 'pf-msg' + (kind ? ' ' + kind : ''); }
    function refreshDirty() { var d = isDirty(); saveBtn.disabled = !d; resetBtn.hidden = !d; if (d) setMsg('Unsaved changes'); }

    function paint(res) {
      var d = res.data;
      $$('[data-show]').forEach(function (el) {
        var k = el.getAttribute('data-show');
        var v = k === 'email' ? (d.email || res.user.email) : d[k];
        el.textContent = v ? String(v) : '—';
      });
      var av = $('#pf-avatar'), ph = typeof d.photo === 'string' && d.photo.indexOf('data:image/') === 0 ? d.photo : '';
      av.textContent = ph ? '' : initials(d.name || res.user.email);
      av.classList.toggle('has-photo', !!ph); av.style.backgroundImage = ph ? 'url(' + ph + ')' : '';
      $('#pf-photo-rm').hidden = !ph;
      $('#pf-photo-btn').textContent = RubyPrefs.t(ph ? 'Change photo' : 'Upload photo');
      $('#pf-created').textContent = fmtDate(d.createdAt);
      $('#pf-updated').textContent = fmtDate(d.updatedAt);
      $('#pf-docid').textContent = res.docId;
      var st = $('#pf-status');
      st.textContent = d.active === true ? 'Active' : 'Inactive';
      st.className = 'badge ' + (d.active === true ? 'b-ok' : 'b-mute');
      original = {};
      fields().forEach(function (i) { var k = i.getAttribute('data-f'); original[k] = String(d[k] || ''); i.value = original[k]; });
      refreshDirty(); setMsg('');
      renderSidebar();
    }

    function fail(err) {
      loading.hidden = true; body.hidden = true;
      errBox.textContent = PROFILE_ERR[err && err.code] || PROFILE_ERR.other;
      errBox.hidden = false;
      if (window.console) console.warn('[Rubytious] profile:', err && err.code, err);
    }

    if (!window.RubyAuth) { fail({ code: 'unavailable' }); return; }
    window.RubyAuth.loadProfile().then(function (res) {
      loading.hidden = true; body.hidden = false; paint(res);
    }, fail);

    form.addEventListener('input', refreshDirty);
    resetBtn.addEventListener('click', function () {
      fields().forEach(function (i) { i.value = original[i.getAttribute('data-f')] || ''; });
      refreshDirty(); setMsg('');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = values();
      var nameIn = $('[data-f="name"]', form);
      if (!v.name) { setMsg('Display name cannot be empty.', 'err'); nameIn.focus(); return; }
      if (v.phone && !/^[+0-9 ()-]{6,20}$/.test(v.phone)) { setMsg('Phone number can only contain digits, spaces, +, - and brackets.', 'err'); $('[data-f="phone"]', form).focus(); return; }
      saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; setMsg('');
      window.RubyAuth.saveProfile(v).then(function (data) {
        saveBtn.textContent = 'Save changes';
        window.RubyAuth.loadProfile().then(function (res) { paint(res); setMsg('Saved', 'ok'); }, function () { setMsg('Saved', 'ok'); });
      }, function (err) {
        saveBtn.textContent = 'Save changes'; saveBtn.disabled = false;
        setMsg(PROFILE_ERR[err && err.code] || PROFILE_ERR.other, 'err');
        if (window.console) console.warn('[Rubytious] save profile:', err && err.code, err);
      });
    });
    $('#pf-pw').addEventListener('click', function () {
      var s = session() || {}, b = this;
      b.disabled = true;
      window.RubyAuth.resetPassword(s.email).then(function () {
        $('#pf-pw-msg').textContent = 'Password reset link sent to your email.';
      }, function () {
        b.disabled = false;
        $('#pf-pw-msg').textContent = 'Could not send the link. Please try again.';
      });
    });
    window.addEventListener('beforeunload', function (e) { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

    /* ---------- profile photo (square, 320 px JPEG stored with the profile) ---------- */
    var pmsg = $('#pf-photo-msg');
    function savePhoto(dataUrl, done) {
      pmsg.textContent = RubyPrefs.t('Saving…');
      window.RubyAuth.saveProfile({ photo: dataUrl }).then(function () {
        return window.RubyAuth.loadProfile();
      }).then(function (res) { paint(res); pmsg.textContent = RubyPrefs.t(done); }, function (err) {
        pmsg.textContent = PROFILE_ERR[err && err.code] || PROFILE_ERR.other;
        if (window.console) console.warn('[Rubytious] photo:', err && err.code, err);
      });
    }
    /* crop dialog: drag to move, slider / wheel / keys to zoom; output 320 × 320 JPEG */
    var dlg = $('#crop-dlg'), cv = $('#crop-cv'), cg = cv.getContext('2d'), zoomIn = $('#crop-z');
    var C = cv.width, crop = { img: null, base: 1, zoom: 1, x: 0, y: 0 };
    function clamp() {
      var sc = crop.base * crop.zoom, w = crop.img.width * sc, h = crop.img.height * sc;
      var mx = Math.max(0, (w - C) / 2), my = Math.max(0, (h - C) / 2);
      crop.x = Math.min(mx, Math.max(-mx, crop.x)); crop.y = Math.min(my, Math.max(-my, crop.y));
    }
    function drawCrop(ctx, size) {
      var k = size / C, sc = crop.base * crop.zoom * k, w = crop.img.width * sc, h = crop.img.height * sc;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(crop.img, size / 2 - w / 2 + crop.x * k, size / 2 - h / 2 + crop.y * k, w, h);
    }
    function redraw() { clamp(); drawCrop(cg, C); }
    function setZoom(z, keepCenter) { crop.zoom = Math.min(4, Math.max(1, z)); zoomIn.value = crop.zoom; redraw(); }
    function openCrop(img) {
      crop.img = img; crop.base = Math.max(C / img.width, C / img.height); crop.zoom = 1; crop.x = 0; crop.y = 0; zoomIn.value = 1;
      redraw();
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      cv.focus();
    }
    function closeCrop() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); crop.img = null; }
    var drag = null;
    cv.addEventListener('pointerdown', function (e) {
      if (!crop.img) return;
      var r = cv.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, k: C / r.width, ox: crop.x, oy: crop.y };
      cv.setPointerCapture(e.pointerId); cv.classList.add('grabbing');
    });
    cv.addEventListener('pointermove', function (e) {
      if (!drag) return;
      crop.x = drag.ox + (e.clientX - drag.x) * drag.k; crop.y = drag.oy + (e.clientY - drag.y) * drag.k; redraw();
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function () { drag = null; cv.classList.remove('grabbing'); }); });
    cv.addEventListener('wheel', function (e) { if (!crop.img) return; e.preventDefault(); setZoom(crop.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06)); }, { passive: false });
    cv.addEventListener('keydown', function (e) {
      if (!crop.img) return;
      var step = 20, map = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      if (map[e.key]) { e.preventDefault(); crop.x += map[e.key][0]; crop.y += map[e.key][1]; redraw(); }
      if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(crop.zoom + .1); }
      if (e.key === '-') { e.preventDefault(); setZoom(crop.zoom - .1); }
    });
    zoomIn.addEventListener('input', function () { setZoom(Number(zoomIn.value)); });
    $('#crop-reset').addEventListener('click', function () { crop.zoom = 1; crop.x = 0; crop.y = 0; zoomIn.value = 1; redraw(); });
    $('#crop-cancel').addEventListener('click', closeCrop);
    dlg.addEventListener('cancel', function () { crop.img = null; });
    $('#crop-save').addEventListener('click', function () {
      if (!crop.img) return;
      var out = document.createElement('canvas'); out.width = 320; out.height = 320;
      drawCrop(out.getContext('2d'), 320);
      var data = out.toDataURL('image/jpeg', 0.86);
      closeCrop();
      savePhoto(data, 'Photo saved');
    });
    $('#pf-photo-in').addEventListener('change', function () {
      var f = this.files[0], input = this; if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5 * 1024 * 1024) { pmsg.textContent = RubyPrefs.t('Use a JPG, PNG or WebP under 5 MB.'); input.value = ''; return; }
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () { input.value = ''; openCrop(img); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); };
      img.onerror = function () { pmsg.textContent = RubyPrefs.t('This image could not be read.'); input.value = ''; };
      img.src = url;
    });
    $('#pf-photo-rm').addEventListener('click', function () { if (confirm(RubyPrefs.t('Remove your profile photo?'))) savePhoto('', 'Photo removed'); });
  }

  /* ================================================================== ORGANIZATION CHART (Firestore: directory) */
  function initOrg() {
    /* People come only from directory/{uid} — each member's own profile (name, position, department,
       photo, about, reporting line), copied there every time they sign in. Edit the profile and the chart follows. */
    var nodes = [], byKey = {}, me0 = session() || {}, depColor = {}, focusDep = '';
    var box = $('#org'), q = $('#org-q'), dlg = $('#org-dlg');
    var PALETTE = ['#B9232B', '#2D4E7A', '#2F6B4F', '#8A5A12', '#6B3FA0', '#1F7A8C', '#9C3D6B'];
    var CEO_RE = /\bceo\b|chief executive|ประธานเจ้าหน้าที่บริหาร/i, CORE_RE = /core/i, ADV_RE = /advis|ที่ปรึกษา/i, ADV = 'Advisory Team';
    function dc(n) { return depColor[n.department || ''] || '#7A7072'; }
    function nm(n) { return TH() ? (n.name_th || n.name_en || n.name) : (n.name_en || n.name_th || n.name); }
    function nick(n) { return TH() ? (n.nick_th || n.nick_en || n.nickname) : (n.nick_en || n.nick_th || n.nickname); }

    function roster() {
      return fetch('../team.html', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (html) {
        var dom = new DOMParser().parseFromString(html, 'text/html');
        return $$('.ts-thumb[data-member-id]', dom).map(function (b) {
          var g = function (a) { return b.getAttribute(a) || ''; }, av = $('.ts-av img', b);
          return { id: g('data-member-id'), name_th: g('data-name-th'), name_en: g('data-name-en'), nick_th: g('data-nick-th'), nick_en: g('data-nick-en'),
            abbr: g('data-abbr'), position: g('data-title'), department: g('data-group'), avatar: av ? '../' + av.getAttribute('src') : '' };
        });
      }).catch(function () { return []; });
    }

    function build(list, pubs, dir) {
      nodes = []; byKey = {};
      var acctByPub = {}, uidKey = {};
      dir.forEach(function (a) { if (a.publicId) acctByPub[a.publicId] = a; });
      list.forEach(function (r) {
        var pub = pubs[r.id] || {}, acct = acctByPub[r.id];
        if (pub.active === false) return;
        var n = Object.assign({}, r, {
          key: 'p:' + r.id, publicId: r.id,
          name_th: pub.name_th || r.name_th, name_en: pub.name_en || r.name_en,
          position: pub.position || r.position, department: pub.department || r.department,
          photo: (acct && acct.photo) || pub.photo || r.avatar,
          email: acct ? acct.email : '', bio: (acct && acct.bio) || pub.bio || '', uid: acct ? acct.uid : '', reportsTo: acct ? acct.reportsTo : '',
          hasAccount: !!acct
        });
        nodes.push(n); if (n.uid) uidKey[n.uid] = n.key;
      });
      dir.forEach(function (a) {
        if (a.publicId && acctByPub[a.publicId] && nodes.some(function (n) { return n.publicId === a.publicId; })) return;
        var n = { key: 'u:' + a.uid, uid: a.uid, name: a.name, nickname: a.nickname, position: a.position, department: a.department || '',
          photo: a.photo, email: a.email, bio: a.bio, reportsTo: a.reportsTo, publicId: a.publicId || '', hasAccount: true };
        nodes.push(n); uidKey[a.uid] = n.key;
      });
      nodes.forEach(function (n) { byKey[n.key] = n; });
      // advisors belong to the advisory team, not "Other"
      nodes.forEach(function (n) { if (ADV_RE.test(n.position || '') && (!n.department || ADV_RE.test(n.department))) n.department = ADV; });

      // parents: real reporting lines first, otherwise CEO → core team; other teams grouped under the CEO
      var ceo = nodes.filter(function (n) { return n.abbr === 'CEO' || CEO_RE.test(n.position || ''); })[0];
      var groups = {};
      nodes.slice().forEach(function (n) {
        if (n.reportsTo && uidKey[n.reportsTo] && uidKey[n.reportsTo] !== n.key) { n.parent = uidKey[n.reportsTo]; return; }
        if (ceo && n === ceo) { n.parent = ''; return; }
        if (ceo && CORE_RE.test(n.department || '')) { n.parent = ceo.key; return; }
        var d = n.department || RubyPrefs.t('Other'), gk = 'd:' + d;
        // the advisory team sits beside the CEO, not under them
        if (!groups[gk]) { groups[gk] = { key: gk, virtual: true, name: d, department: n.department || '', parent: ceo && d !== ADV ? ceo.key : '' }; }
        n.parent = gk;
      });
      Object.keys(groups).forEach(function (k) { nodes.push(groups[k]); byKey[k] = groups[k]; });

      depColor = {};
      nodes.filter(function (n) { return !n.virtual; }).map(function (n) { return n.department || ''; })
        .filter(function (d, i, a) { return a.indexOf(d) === i; }).sort()
        .forEach(function (d, i) { depColor[d] = PALETTE[i % PALETTE.length]; });
    }

    function kids(n) { return nodes.filter(function (c) { return c.parent === n.key; }); }
    function card(n) {
      var role = n.position || '—';
      return '<button type="button" class="org-node" data-key="' + esc(n.key) + '" style="--dc:' + dc(n) + '">' + avatarHTML(nm(n), n.photo, 'org-av') +
        '<span class="org-txt" data-no-i18n><strong>' + esc(nm(n)) + (n.uid && n.uid === me0.uid ? ' <em>' + esc(RubyPrefs.t('You')) + '</em>' : '') + '</strong>' +
        (nick(n) ? '<span class="org-nick">' + esc(nick(n)) + '</span>' : '') +
        '<span class="org-pos">' + esc(RubyPrefs.t(role)) + '</span>' + (n.department ? '<span class="org-dep">' + esc(RubyPrefs.t(n.department)) + '</span>' : '') + '</span></button>';
    }
    function branch(n) {
      var ch = kids(n);
      if (n.virtual) {
        var leaf = ch.every(function (c) { return !kids(c).length; });
        return '<li><div class="org-dept" style="--dc:' + (depColor[n.department] || '#7A7072') + '">' + esc(RubyPrefs.t(n.name)) + ' <span>' + ch.length + '</span></div>' +
          '<ul class="' + (leaf ? 'org-stack' : '') + '">' + ch.map(function (c) { return leaf ? '<li>' + card(c) + '</li>' : branch(c); }).join('') + '</ul></li>';
      }
      return '<li>' + card(n) + (ch.length ? '<ul>' + ch.map(branch).join('') + '</ul>' : '') + '</li>';
    }
    function paint() {
      var people = nodes.filter(function (n) { return !n.virtual; });
      var roots = nodes.filter(function (n) { return !n.parent || !byKey[n.parent]; });
      var html = roots.length > 1
        ? '<ul class="org-tree"><li><div class="org-root"><img src="../assets/img/rubytious-mark.png?v=20261210f" alt="" width="40" height="40"><strong>Rubytious</strong></div><ul>' + roots.map(branch).join('') + '</ul></li></ul>'
        : '<ul class="org-tree">' + roots.map(branch).join('') + '</ul>';
      box.innerHTML = people.length ? html : '<p class="small" style="padding:24px">' + esc(RubyPrefs.t('No members yet.')) + '</p>';
      var noAccount = people.filter(function (n) { return !n.hasAccount; }).length;
      var hint = $('#org-hint');
      hint.hidden = !can('users.manage') || people.some(function (n) { return n.reportsTo; });
      hint.textContent = RubyPrefs.t('The chart shows members who have signed in. Set “Reports to” in Team Management to change the reporting lines.');
      var deps = Object.keys(depColor);
      $('#org-stats').innerHTML =
        '<span class="org-stat"><b>' + people.length + '</b>' + esc(RubyPrefs.t('people')) + '</span>' +
        '<span class="org-stat"><b>' + deps.length + '</b>' + esc(RubyPrefs.t('departments')) + '</span>' +
        '<span class="org-stat"><b>' + people.filter(function (n) { return kids(n).length; }).length + '</b>' + esc(RubyPrefs.t('team leads')) + '</span>';
      $('#org-legend').innerHTML = deps.map(function (d) {
        var c = people.filter(function (n) { return (n.department || '') === d; }).length;
        return '<button type="button" class="org-chip' + (focusDep === d ? ' on' : '') + '" data-dep="' + esc(d) + '" style="--dc:' + depColor[d] + '" aria-pressed="' + (focusDep === d) + '"><i></i>' + esc(d ? RubyPrefs.t(d) : RubyPrefs.t('Other')) + ' <span>' + c + '</span></button>';
      }).join('');
      filter();
      requestAnimationFrame(fitView);
    }
    function filter() {
      var t = (q.value || '').trim().toLowerCase();
      $$('.org-node', box).forEach(function (el) {
        var n = byKey[el.getAttribute('data-key')] || {};
        var hit = t && [n.name_th, n.name_en, n.name, n.nick_th, n.nick_en, n.nickname, n.position, n.department].join(' ').toLowerCase().indexOf(t) > -1;
        var inDep = !focusDep || (n.department || '') === focusDep;
        el.classList.toggle('is-hit', !!hit);
        el.classList.toggle('is-dim', (!!t && !hit) || !inDep);
      });
      var first = $('.org-node.is-hit', box); if (first) first.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
    function open(key) {
      var n = byKey[key]; if (!n || n.virtual) return;
      dlg.style.setProperty('--dc', dc(n));
      $('#org-d-av').innerHTML = avatarHTML(nm(n), n.photo, 'org-d-avatar');
      $('#org-d-name').textContent = nm(n);
      $('#org-d-pos').textContent = [RubyPrefs.t(n.position || ''), nick(n) ? '(' + nick(n) + ')' : ''].filter(Boolean).join(' ');
      $('#org-d-dep').textContent = n.department ? RubyPrefs.t(n.department) : '';
      var up = byKey[n.parent]; if (up && up.virtual) up = byKey[up.parent];
      var team = kids(n).reduce(function (acc, c) { return acc.concat(c.virtual ? kids(c) : [c]); }, []);
      var other = TH() ? (n.name_en || '') : (n.name_th || '');
      var rows = [['Name in the other language', other && other !== nm(n) ? esc(other) : ''],
        ['Email', n.email ? '<a href="mailto:' + esc(n.email) + '">' + esc(n.email) + '</a>' : ''],
        ['Reports to', up ? '<button type="button" class="text-btn" data-go="' + esc(up.key) + '">' + esc(nm(up)) + '</button>' : ''],
        ['Team', team.map(function (c) { return '<button type="button" class="text-btn" data-go="' + esc(c.key) + '">' + esc(nm(c)) + '</button>'; }).join(', ')],
        ['About', n.bio ? esc(n.bio) : ''],
        ['Account', n.hasAccount ? '' : '<span class="badge b-mute">' + esc(RubyPrefs.t('Not signed up yet')) + '</span>']];
      $('#org-d-list').innerHTML = rows.filter(function (r) { return r[1]; }).map(function (r) {
        return '<div><dt>' + esc(RubyPrefs.t(r[0])) + '</dt><dd data-no-i18n>' + r[1] + '</dd></div>';
      }).join('');
      $('#org-d-actions').innerHTML = (n.publicId ? '<a class="btn btn-primary btn-sm" href="../member.html?id=' + encodeURIComponent(n.publicId) + '" target="_blank" rel="noopener">' + esc(RubyPrefs.t('Open member page')) + '</a>' : '') +
        (n.uid && n.uid === me0.uid ? '<a class="btn btn-ghost btn-sm" href="profile.html">' + esc(RubyPrefs.t('Edit my profile')) + '</a>' : '');
      if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    }

    /* zoom + drag-to-pan */
    var wrap = $('#org-wrap'), zoomer = $('#org-zoomer'), scale = 1, moved = false;
    function setScale(z) {
      scale = Math.min(1.6, Math.max(.35, Math.round(z * 100) / 100));
      zoomer.style.transform = 'scale(' + scale + ')';
      zoomer.style.width = box.offsetWidth * scale + 'px'; zoomer.style.height = box.offsetHeight * scale + 'px';
      $('#org-zv').textContent = Math.round(scale * 100) + '%';
    }
    function fitView() {
      var w = box.offsetWidth, avail = wrap.clientWidth - 8;
      setScale(w > avail ? avail / w : 1);
      wrap.scrollLeft = (wrap.scrollWidth - wrap.clientWidth) / 2;
    }
    $('#org-zin').addEventListener('click', function () { setScale(scale + .1); });
    $('#org-zout').addEventListener('click', function () { setScale(scale - .1); });
    $('#org-zfit').addEventListener('click', fitView);
    var pan = null;
    wrap.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      pan = { x: e.clientX, y: e.clientY, l: wrap.scrollLeft, t: wrap.scrollTop }; moved = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (!pan) return;
      var dx = e.clientX - pan.x, dy = e.clientY - pan.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) { moved = true; wrap.classList.add('panning'); }
      wrap.scrollLeft = pan.l - dx; wrap.scrollTop = pan.t - dy;
    });
    window.addEventListener('pointerup', function () { pan = null; wrap.classList.remove('panning'); });
    window.addEventListener('resize', function () { if (nodes.length) fitView(); });
    $('#org-legend').addEventListener('click', function (e) {
      var bt = e.target.closest('[data-dep]'); if (!bt) return;
      var d = bt.getAttribute('data-dep'); focusDep = focusDep === d ? '' : d;
      $$('#org-legend .org-chip').forEach(function (c) { var on = c.getAttribute('data-dep') === focusDep; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
      filter();
    });
    box.addEventListener('click', function (e) { if (moved) { moved = false; return; } var el = e.target.closest('.org-node'); if (el) open(el.getAttribute('data-key')); });
    dlg.addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]'); if (g) { open(g.getAttribute('data-go')); return; }
      if (e.target === dlg) dlg.close();
    });
    $('#org-dlg-x').addEventListener('click', function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); });
    q.addEventListener('input', filter);

    if (!window.RubyAuth || !window.RubyAuth.directoryAll) { box.innerHTML = '<p class="err" style="padding:24px">' + esc(RubyPrefs.t('Could not load Firebase. Reload the page.')) + '</p>'; return; }
    window.RubyAuth.directoryAll().then(function (dir) { build([], {}, dir); paint(); }, function (e) {
      box.innerHTML = '<p class="err" style="padding:24px">' + esc(RubyPrefs.t('Could not load the team list. Check the Firestore rules for directory.')) + '</p>';
      if (window.console) console.warn('[Rubytious] org:', e && e.code, e);
    });
  }

  /* Load my CV from Firestore first, keep a copy in this browser, then build the page. */
  function cloudFirst(init) {
    if (!window.RubyAuth || !window.RubyAuth.cvLoad) { window.__cvCloudErr = { code: 'ruby/no-firebase' }; init(); return; }
    var note = $('#save-state'); if (note) note.textContent = 'Loading your CV…';
    window.RubyAuth.cvLoad().then(function (res) {
      window.__cvCloud = res || {};
      var sess0 = session(); if (sess0 && res && res.uid && !sess0.uid) { sess0.uid = res.uid; sess('ruby.session', sess0); }
      if (res && res.cv && res.cv.v === 2) { try { localStorage.setItem(cvKey(), JSON.stringify(res.cv)); } catch (e) {} }
      init();
    }, function (err) {
      window.__cvCloudErr = err || {};
      if (window.console) console.warn('[Rubytious] CV load:', err && err.code, err);
      init();
    });
  }

  /* ================================================================== SHARED WITH ME */
  function initShared() {
    var list = $('#sh-list'), view = $('#sh-view'), sheet = $('#cv'), items = [];
    function fit() {
      var outer = $('#pv-outer'), scale = $('#pv-scale'), d = view._d; if (!d) return;
      var pp = PAPER[d.paper] || PAPER.a4, k = Math.min(1, (outer.clientWidth || 600) / pp.w);
      scale.style.transform = 'scale(' + k + ')'; scale.style.width = pp.w + 'px';
      outer.style.height = Math.ceil(sheet.offsetHeight * k) + 'px';
    }
    function open(i) {
      var it = items[i], d = it.cv;
      $$('.sh-item', list).forEach(function (b, k) { b.setAttribute('aria-current', String(k === i)); });
      if (!d || d.v !== 2) { view.hidden = false; $('#sh-title').textContent = it.name; sheet.innerHTML = '<p class="hint" style="padding:24px">This CV is empty.</p>'; return; }
      view._d = d; view.hidden = false;
      $('#sh-title').textContent = it.name;
      $('#sh-updated').textContent = it.updatedAt ? it.updatedAt.toLocaleDateString(RubyPrefs.locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
      var pp = PAPER[d.paper] || PAPER.a4;
      $('#cv-page').textContent = '@page{size:' + pp.css + ';margin:' + pageMargin(d) + '}';
      sheet.className = sheetClass(d);
      sheet.style.setProperty('--cv-font', FONTS[d.font] || FONTS.garamond);
      sheet.style.setProperty('--cv-size', d.size + 'pt');
      sheet.style.setProperty('--cv-accent', d.accent);
      sheet.setAttribute('lang', d.cvlang);
      sheet.innerHTML = renderCV(d, {});
      fit();
      try { history.replaceState(null, '', '?from=' + encodeURIComponent(it.uid)); } catch (e) {}
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe($('#pv-outer'));
    list.addEventListener('click', function (e) { var b = e.target.closest('.sh-item'); if (b) open(Number(b.getAttribute('data-i'))); });
    $('#download-pdf').addEventListener('click', function () {
      var d = view._d; if (!d) return;
      var t = document.title; document.title = ((d.p.name || 'CV').trim().replace(/\s+/g, '_')) + '_CV';
      setTimeout(function () { window.print(); document.title = t; }, 50);
    });
    if (!window.RubyAuth || !window.RubyAuth.sharedWithMe) { list.innerHTML = '<p class="err">Could not load Firebase.</p>'; return; }
    window.RubyAuth.sharedWithMe().then(function (res) {
      items = res;
      if (!items.length) { list.innerHTML = '<div class="panel" style="padding:24px"><p class="small" style="margin:0">Nobody has shared a CV with you yet.</p></div>'; return; }
      list.innerHTML = items.map(function (it, i) {
        return '<button type="button" class="user-chip sh-item" data-i="' + i + '"><span class="avatar" aria-hidden="true">' + esc(initials(it.name)) + '</span>' +
          '<span class="uc-txt" data-no-i18n><strong>' + esc(it.name) + '</strong><span>' + esc(it.email) + '</span></span></button>';
      }).join('');
      var want = new URLSearchParams(location.search).get('from');
      var idx = Math.max(0, items.findIndex(function (x) { return x.uid === want; }));
      open(idx);
    }, function (err) {
      list.innerHTML = '<p class="err">Could not load shared CVs. Check the Firestore rules for cvs.</p>';
      if (window.console) console.warn('[Rubytious] shared CVs:', err && err.code, err);
    });
  }

  /* ================================================================== boot */
  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.getAttribute('data-page');
    if (page === 'login') { initLogin(); return; }
    if (page === 'signup') { initSignup(); return; }
    if (!session()) { location.replace('login.html?expired=1'); return; }   // quick check; portal-auth.js verifies with Firebase
    var roleAtStart = role();
    document.addEventListener('rubyauth:profile', function () {
      if (role() !== roleAtStart) { location.reload(); return; }   // an admin changed this member's role
      renderSidebar();
    });
    renderSidebar();
    ({ dashboard: initDashboard, attendance: initAttendance, finance: initFinance,
       resume: function () { cloudFirst(initResume); }, portfolio: initCard,
       admin: initAdmin, profile: initProfile, shared: initShared, org: initOrg }[page] || function () {})();
  });
})();
