/* Rubytious Team Portal — front-end prototype
 *
 * Sign-in and "My profile" use Firebase (see assets/js/portal-auth.js, which exposes
 * window.RubyAuth). Attendance, finance, CV and admin screens still keep their data in
 * this browser (localStorage) — move them to Firestore the same way as the profile.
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
  var DEFAULT_PERMS = {
    'attendance.own': [1, 1, 1, 1], 'attendance.team.view': [1, 1, 0, 0], 'attendance.export': [1, 0, 0, 0], 'attendance.edit': [1, 0, 0, 0],
    'finance.view': [1, 1, 1, 0], 'finance.reports': [1, 1, 1, 0], 'finance.records.manage': [1, 0, 1, 0], 'finance.receipts.upload': [1, 0, 1, 0],
    'profile.own.edit': [1, 1, 1, 1], 'profile.company.view': [1, 1, 1, 1], 'profile.publish': [1, 1, 1, 1],
    'users.manage': [1, 0, 0, 0], 'roles.manage': [1, 0, 0, 0], 'announcements.post': [1, 1, 0, 0], 'system.settings': [1, 0, 0, 0]
  };
  function perms() { return store('ruby.perms') || JSON.parse(JSON.stringify(DEFAULT_PERMS)); }

  /* ------------------------------------------------------------------ session (demo) */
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

  /* ------------------------------------------------------------------ audit log (demo) */
  var SEED_LOG = [
    { t: '28 Nov 09:14', who: '[Admin]', what: 'changed role of [Member D] to Team Member', area: 'Roles' },
    { t: '27 Nov 16:40', who: '[Finance user]', what: 'added expense “Design software licences”', area: 'Finance' },
    { t: '27 Nov 11:02', who: '[Admin]', what: 'corrected check-out time for [Member B]', area: 'Attendance' },
    { t: '26 Nov 18:20', who: '[Executive]', what: 'exported November finance report', area: 'Finance' },
    { t: '25 Nov 10:00', who: 'System', what: 'expired 3 inactive sessions', area: 'Security' }
  ];
  function audit(what, area) {
    var log = store('ruby.audit') || SEED_LOG.slice();
    var d = new Date();
    log.unshift({ t: d.getDate() + ' ' + d.toLocaleString(RubyPrefs.locale(), { month: 'short' }) + ' ' + hm(d), who: (session() || {}).name || 'Demo user', what: what, area: area });
    store('ruby.audit', log.slice(0, 50));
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

  function unreadCount() { return (store('ruby.notes') || NOTES).filter(function (n) { return !n.read; }).length; }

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
          '<img class="logo-blend" src="../assets/img/rubytious-mark.png?v=20261209c" alt="" width="40" height="40">' +
          '<span style="display:flex;flex-direction:column;line-height:1.15"><span style="font-family:var(--f-head);font-weight:800;font-size:15px">Rubytious</span><span style="font-size:12px;color:var(--ink-2);font-weight:550">Team Portal</span></span>' +
        '</a>' +
        '<button type="button" class="icon-btn side-toggle" aria-label="Toggle menu" aria-expanded="true" style="width:40px;height:40px">' + I.menu + '</button>' +
      '</div>' +
      userChip(active === 'profile') +
      '<nav aria-label="Portal" style="display:flex;flex-direction:column;gap:2px">' +
        '<p class="side-group">Overview</p>' + link('dashboard', 'dashboard.html', 'dash', 'Dashboard') +
        '<p class="side-group">Workspace</p>' + link('attendance', 'attendance.html', 'clock', 'Attendance') +
        (can('finance.view') ? link('finance', 'finance.html', 'chart', 'Company Finance', '<span class="badge b-mute" style="margin-left:auto;height:20px;font-size:10.5px;padding:0 7px">Restricted</span>') : '') +
        '<p class="side-group">My professional profile</p>' +
        link('personal', 'resume.html#personal', 'user', 'Personal Information') +
        link('resume', 'resume.html', 'doc', 'CV / Resume Builder') +
        link('portfolio', 'portfolio.html', 'case', 'My Portfolio') +
        link('certs', 'resume.html#ed-certs', 'award', 'Certificates &amp; Achievements') +
        (role() === 'admin' ?
          '<p class="side-group">Administration</p>' +
          link('team', 'admin.html#members', 'team', 'Team Management') +
          link('attAdmin', 'attendance.html#team', 'cal', 'Attendance Management') +
          link('finAdmin', 'finance.html#records', 'cash', 'Financial Management') +
          link('roles', 'admin.html', 'shield', 'Roles &amp; Permissions') +
          link('system', 'admin.html#audit', 'gear', 'System Settings') : '') +
        '<p class="side-group">Account</p>' +
        link('notifications', 'dashboard.html#notifications', 'bell', 'Notifications', n ? '<span class="badge b-ruby" style="margin-left:auto;height:20px;font-size:11px;padding:0 7px">' + n + '</span>' : '') +
        link('profile', 'profile.html', 'user', 'My profile') +
        '<a href="login.html" class="side-link" data-logout>' + I.out + '<span>Log out</span></a>' +
        (window.RubyPrefs ? RubyPrefs.controlsHTML() : '') +
      '</nav>';
    el.className = 'sidebar';
    el.innerHTML = html;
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

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
  }
  function userChip(on) {
    var s = session() || {};
    return '<a href="profile.html" class="user-chip' + (on ? ' is-active' : '') + '" aria-label="My profile"' + (on ? ' aria-current="page"' : '') + '>' +
      '<span class="avatar" aria-hidden="true">' + esc(initials(s.name)) + '</span>' +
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
  var NOTES = [
    { id: 1, title: 'Attendance reminder', body: 'Remember to check in when you start work.', tag: 'Attendance', kind: 'warn', read: false },
    { id: 2, title: '[Company announcement title]', body: '[Announcement text from management.]', tag: 'Announcement', kind: 'ruby', read: false },
    { id: 3, title: 'Complete your professional profile', body: 'Your CV is not finished yet.', tag: 'Profile', kind: 'info', read: false },
    { id: 4, title: 'System update', body: 'PDF export now supports the Executive Profile template.', tag: 'System', kind: 'mute', read: true }
  ];

  function attToday() { return (store('ruby.att') || {})[todayKey()] || {}; }
  function saveAttToday(rec) { var all = store('ruby.att') || {}; all[todayKey()] = rec; store('ruby.att', all); }

  function initDashboard() {
    var s = session();
    var initials = s.name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
    $$('[data-initials]').forEach(function (e) { e.textContent = initials; });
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
      $('#btn-in').disabled = status !== 'none';
      $('#btn-out').disabled = status !== 'working';
      $('#att-hint').textContent = status === 'none' ? 'Check-in records the time with your account. One check-in per day.'
        : status === 'working' ? 'You are checked in. Check out when your day ends.'
        : 'Day complete. Duplicate check-ins are blocked — ask an admin to correct a record.';
    }
    $('#btn-in').addEventListener('click', function () {
      var r = attToday(); if (r.in) return;               // server must also reject duplicates
      saveAttToday({ in: Date.now() }); paintAtt();
    });
    $('#btn-out').addEventListener('click', function () {
      var r = attToday(); if (!r.in || r.out) return;     // invalid check-out guard
      r.out = Date.now(); saveAttToday(r); paintAtt();
    });
    setInterval(paintAtt, 30000);

    /* notifications */
    var colors = { warn: 'var(--warn)', ruby: 'var(--ruby-text)', info: 'var(--info)', mute: 'var(--ink-3)' };
    function notes() { return store('ruby.notes') || NOTES.map(function (n) { return Object.assign({}, n); }); }
    function paintNotes() {
      var list = notes();
      var unread = list.filter(function (n) { return !n.read; }).length;
      $('#unread-count').textContent = unread + ' unread';
      $('#bell-dot').hidden = !unread;
      $('#bell').setAttribute('aria-label', 'Notifications, ' + unread + ' unread');
      $('#note-list').innerHTML = list.map(function (n) {
        return '<div class="ntf">' +
          '<span class="dot" style="background:' + (n.read ? 'transparent' : colors[n.kind]) + '" aria-hidden="true"></span>' +
          '<div style="flex:1;min-width:200px;display:flex;flex-direction:column;gap:2px"><p style="margin:0;font-weight:' + (n.read ? 500 : 700) + '">' + (n.read ? '' : '<span class="sr-only">Unread: </span>') + esc(n.title) + '</p><p class="small">' + esc(n.body) + '</p></div>' +
          '<span class="badge b-' + n.kind + '">' + esc(n.tag) + '</span>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-note="' + n.id + '">' + (n.read ? 'Mark unread' : 'Mark read') + '</button>' +
        '</div>';
      }).join('');
      renderSidebar();
    }
    $('#note-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-note]'); if (!b) return;
      var id = Number(b.getAttribute('data-note'));
      store('ruby.notes', notes().map(function (n) { return n.id === id ? Object.assign(n, { read: !n.read }) : n; }));
      paintNotes();
    });
    $('#mark-all').addEventListener('click', function () {
      store('ruby.notes', notes().map(function (n) { return Object.assign(n, { read: true }); })); paintNotes();
    });

    initRoleSwitch(paintRole);
    paintRole(); paintAtt(); paintNotes();
  }

  /* ================================================================== ATTENDANCE */
  var TEAM = [
    { id: 'A', name: '[Member A]', dept: 'x', deptName: '[Department X]', days: 18, mins: 8780, leave: 1, today: 'working' },
    { id: 'B', name: '[Member B]', dept: 'x', deptName: '[Department X]', days: 19, mins: 9125, leave: 0, today: 'out' },
    { id: 'C', name: '[Member C]', dept: 'y', deptName: '[Department Y]', days: 16, mins: 7720, leave: 3, today: 'leave' },
    { id: 'D', name: '[Member D]', dept: 'y', deptName: '[Department Y]', days: 17, mins: 8355, leave: 0, today: 'none' }
  ];
  var STATUS = { working: ['Working', 'b-ok'], out: ['Checked out', 'b-info'], leave: ['On leave', 'b-warn'], none: ['Not checked in', 'b-mute'] };

  function sampleMonth(year, month) {
    // deterministic sample hours for weekdays up to today
    var days = new Date(year, month + 1, 0).getDate(), out = {};
    var today = new Date();
    for (var d = 1; d <= days; d++) {
      var dt = new Date(year, month, d), wd = dt.getDay();
      if (wd === 0 || wd === 6 || dt > today) continue;
      var seed = (d * 37 + month * 11) % 23;
      out[d] = seed === 5 ? -1 : 6.4 + (seed % 10) * 0.29;
    }
    var real = store('ruby.att') || {};
    Object.keys(real).forEach(function (k) {
      var p = k.split('-');
      if (Number(p[0]) === year && Number(p[1]) === month + 1 && real[k].in) {
        out[Number(p[2])] = ((real[k].out || Date.now()) - real[k].in) / 3600000;
      }
    });
    return out;
  }

  function initAttendance() {
    var view = new Date(); view.setDate(1);
    function paintMine() {
      var y = view.getFullYear(), m = view.getMonth();
      var hrs = sampleMonth(y, m);
      $('#cal-title').textContent = view.toLocaleDateString(RubyPrefs.locale(), { month: 'long', year: 'numeric' });
      var first = (new Date(y, m, 1).getDay() + 6) % 7; // Monday-first
      var days = new Date(y, m + 1, 0).getDate();
      var cells = '', present = 0, total = 0, leave = 0;
      for (var i = 0; i < first; i++) cells += '<div class="d lvx"></div>';
      for (var d = 1; d <= days; d++) {
        var v = hrs[d], cls = 'lv0', lab = '';
        if (v === -1) { cls = 'lvl'; lab = 'Leave'; leave++; }
        else if (v > 0) { cls = v < 7 ? 'lv1' : (v <= 8.5 ? 'lv2' : 'lv3'); lab = v.toFixed(1) + 'h'; present++; total += v; }
        cells += '<div class="d ' + cls + '"><span>' + d + '</span><span style="font-size:10px;opacity:.85">' + lab + '</span></div>';
      }
      $('#cal').innerHTML = cells;
      $('#cal').setAttribute('aria-label', 'Attendance heat map: ' + present + ' days present, ' + leave + ' on leave');
      $('#stat-days').textContent = present;
      $('#stat-hours').textContent = dur(Math.round(total * 60));
      $('#stat-avg').textContent = present ? dur(Math.round(total * 60 / present)) : '—';
      $$('[data-month]').forEach(function (e) { e.textContent = view.toLocaleDateString(RubyPrefs.locale(), { month: 'long' }); });

      var r = attToday();
      var st = !r.in ? 'none' : (r.out ? 'out' : 'working');
      $('#today-status').innerHTML = '<span class="badge ' + STATUS[st][1] + '">' + STATUS[st][0] + '</span>';
      $('#today-times').textContent = 'First check-in ' + hm(r.in) + ' · Last check-out ' + hm(r.out);

      var rows = [];
      for (var dd = days; dd >= 1 && rows.length < 10; dd--) {
        var hv = hrs[dd]; if (hv === undefined) continue;
        var date = new Date(y, m, dd).toLocaleDateString(RubyPrefs.locale(), { weekday: 'short', day: 'numeric', month: 'short' });
        if (hv === -1) rows.push([date, '—', '—', '—', 'On leave', 'b-warn']);
        else {
          var inH = 8 + ((dd * 7) % 3), inM = (dd * 13) % 60, mins = Math.round(hv * 60);
          var outT = inH * 60 + inM + mins;
          rows.push([date, pad(inH) + ':' + pad(inM), pad(Math.floor(outT / 60)) + ':' + pad(outT % 60), dur(mins), 'Checked out', 'b-info']);
        }
      }
      $('#log-body').innerHTML = rows.map(function (r) {
        return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td class="r">' + r[3] + '</td><td><span class="badge ' + r[5] + '">' + r[4] + '</span></td></tr>';
      }).join('') || '<tr><td colspan="5" class="small" style="text-align:center;padding:28px">No records this month.</td></tr>';
    }
    $('#prev-month').addEventListener('click', function () { view.setMonth(view.getMonth() - 1); paintMine(); });
    $('#next-month').addEventListener('click', function () { view.setMonth(view.getMonth() + 1); paintMine(); });

    function filtered() {
      var fm = $('#f-member').value, fd = $('#f-dept').value;
      return TEAM.filter(function (t) { return (fm === 'all' || t.id === fm) && (fd === 'all' || t.dept === fd); });
    }
    function paintTeam() {
      var box = $('#team-view');
      if (!can('attendance.team.view')) { deny(box, 'attendance.team.view'); return; }
      if (!box.dataset.ready) { box.innerHTML = $('#team-template').innerHTML; box.dataset.ready = '1'; bindTeam(); }
      $('#export-btn').hidden = !can('attendance.export');
      var list = filtered();
      $('#team-body').innerHTML = list.map(function (t) {
        return '<tr><td><span style="display:flex;gap:10px;align-items:center"><span class="avatar" style="width:30px;height:30px;font-size:11px">' + t.id + '</span>' + esc(t.name) + '</span></td><td>' + esc(t.deptName) + '</td><td class="r">' + t.days + '</td><td class="r">' + dur(t.mins) + '</td><td class="r">' + t.leave + '</td><td><span class="badge ' + STATUS[t.today][1] + '">' + STATUS[t.today][0] + '</span></td></tr>';
      }).join('');
      $('#no-rows').hidden = list.length > 0;
    }
    function bindTeam() {
      ['#f-member', '#f-dept'].forEach(function (s) { $(s).addEventListener('change', paintTeam); });
      $('#export-btn').addEventListener('click', function () {
        var rows = [['Member', 'Department', 'Days present', 'Total hours', 'Leave days']].concat(filtered().map(function (t) {
          return [t.name, t.deptName, t.days, (t.mins / 60).toFixed(2), t.leave];
        }));
        var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
        var url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
        var a = document.createElement('a'); a.href = url; a.download = 'attendance-sample-' + todayKey() + '.csv';
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        audit('exported attendance report (' + (rows.length - 1) + ' rows)', 'Attendance');
        var ok = $('#export-ok'); ok.hidden = false; ok.textContent = 'Exported ' + (rows.length - 1) + ' rows (sample data).';
      });
    }

    var tabs = $$('[role=tab]');
    function select(id) {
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
    paintMine();
    select(location.hash === '#team' ? 'team-view' : 'mine-view');
  }

  /* ================================================================== FINANCE */
  var SEED_TX = [
    { date: '2026-11-26', desc: 'Sample client invoice #014', cat: 'Client project', type: 'Income', amt: 180000, rc: 'invoice.pdf' },
    { date: '2026-11-25', desc: 'Monthly payroll (sample)', cat: 'Salaries', type: 'Expense', amt: 240000, rc: 'payroll.pdf' },
    { date: '2026-11-20', desc: 'Design software licences', cat: 'Software & tools', type: 'Expense', amt: 12400, rc: 'receipt.png' },
    { date: '2026-11-15', desc: 'Sample client invoice #013', cat: 'Client project', type: 'Income', amt: 260000, rc: 'invoice.pdf' },
    { date: '2026-11-05', desc: 'Office rent — November', cat: 'Office & rent', type: 'Expense', amt: 60000, rc: 'receipt.pdf' },
    { date: '2026-11-02', desc: 'Social ads campaign', cat: 'Marketing', type: 'Expense', amt: 38000, rc: '' }
  ];
  function initFinance() {
    var main = $('#finance-main');
    var tpl = $('#finance-template').innerHTML;
    var filter = 'all';

    function paint() {
      if (!can('finance.view')) { deny(main, 'finance.view'); return; }
      main.innerHTML = tpl;
      var canEdit = can('finance.records.manage');
      $('#access-label').textContent = canEdit ? 'Access: view + manage records' : 'Access: view overview & reports';
      $('#add-panel').hidden = !canEdit;

      // monthly bars (sample)
      var labels = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'], inc = [420, 380, 510, 465, 540, 600], exp = [310, 345, 360, 330, 395, 410], max = 650;
      $('#bars').innerHTML = labels.map(function (l, i) {
        return '<div class="m" tabindex="0" aria-label="' + l + ': income ' + inc[i] + 'k, expenses ' + exp[i] + 'k baht"><span class="tip">' + l + ' · In ฿' + inc[i] + 'k · Out ฿' + exp[i] + 'k</span><span class="b bi" style="height:' + (inc[i] / max * 100) + '%"></span><span class="b be" style="height:' + (exp[i] / max * 100) + '%"></span></div>';
      }).join('');
      $('#bars-x').innerHTML = labels.map(function (l) { return '<span>' + l + '</span>'; }).join('');

      // categories
      var cats = [['Salaries', 240], ['Office & rent', 60], ['Software & tools', 52], ['Marketing', 38], ['Other', 20]];
      $('#cats').innerHTML = cats.map(function (c) {
        var pct = Math.round(c[1] / 410 * 100) + '%';
        return '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px"><span>' + c[0] + '</span><span class="num" style="font-weight:650">฿' + c[1] + 'k · ' + pct + '</span></div><div class="catbar"><i style="width:' + pct + '"></i></div></div>';
      }).join('');

      paintTx();
      $$('[data-txf]').forEach(function (b) {
        b.addEventListener('click', function () { filter = b.getAttribute('data-txf'); paintTx(); });
      });
      if (canEdit) bindAdd();
      if (location.hash === '#records') { var r = $('#records'); if (r) r.scrollIntoView(); }
    }

    function txs() { return store('ruby.tx') || SEED_TX.slice(); }
    function paintTx() {
      $$('[data-txf]').forEach(function (b) { var on = b.getAttribute('data-txf') === filter; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      var list = txs().filter(function (t) { return filter === 'all' || (filter === 'inc' ? t.type === 'Income' : t.type === 'Expense'); });
      $('#tx-body').innerHTML = list.map(function (t) {
        var isInc = t.type === 'Income';
        return '<tr><td>' + esc(t.date) + '</td><td style="font-weight:600">' + esc(t.desc) + '</td><td>' + esc(t.cat) + '</td><td><span class="badge ' + (isInc ? 'b-ok' : 'b-mute') + '">' + t.type + '</span></td><td>' + (t.rc ? esc(t.rc) : '<span class="badge b-warn">Missing</span>') + '</td><td class="r num" style="color:' + (isInc ? 'var(--ok)' : 'var(--ink)') + '">' + (isInc ? '+' : '−') + '฿' + Number(t.amt).toLocaleString(RubyPrefs.locale(), { minimumFractionDigits: 2 }) + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="small" style="text-align:center;padding:28px">No transactions.</td></tr>';
    }

    function bindAdd() {
      var form = $('#tx-form');
      $('#t-date').value = todayKey();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var desc = $('#t-desc'), amt = $('#t-amt'), file = $('#t-file');
        var ok = true;
        function err(input, msg) {
          var out = document.getElementById(input.getAttribute('aria-describedby'));
          input.classList.toggle('is-error', !!msg);
          if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
          out.textContent = msg || ''; out.hidden = !msg; if (msg) ok = false;
        }
        err(desc, desc.value.trim() ? '' : 'Add a description.');
        err(amt, parseFloat(amt.value) > 0 ? '' : 'Enter an amount greater than 0.');
        var f = file.files[0];
        err(file, f && (f.size > 10 * 1024 * 1024 || !/\.(pdf|jpe?g|png)$/i.test(f.name)) ? 'PDF, JPG or PNG up to 10 MB only.' : '');
        if (!ok) { $('[aria-invalid=true]', form).focus(); return; }
        // Replace with: POST /api/finance/transactions (server checks finance.records.manage, stores file privately)
        var list = txs();
        list.unshift({ date: $('#t-date').value, desc: desc.value.trim(), cat: $('#t-cat').value, type: $('#t-type').value, amt: parseFloat(amt.value), rc: f ? f.name : '' });
        store('ruby.tx', list);
        audit('added ' + $('#t-type').value.toLowerCase() + ' “' + desc.value.trim() + '”', 'Finance');
        form.reset(); $('#t-date').value = todayKey();
        var s = $('#tx-saved'); s.hidden = false;
        setTimeout(function () { s.hidden = true; }, 3000);
        paintTx();
      });
    }
    initRoleSwitch(paint);
    paint();
  }

  /* ================================================================== RESUME */
  // Section headings printed on the CV, per CV language (independent of the portal UI language).
  var CV_H = {
    en: { summary: 'Professional Summary', exp: 'Work Experience', edu: 'Education', skills: 'Skills', projects: 'Projects', certs: 'Certifications & Awards', langs: 'Languages', act: 'Activities & Leadership', contact: 'Contact', present: 'Present' },
    th: { summary: 'ข้อมูลโดยสรุป', exp: 'ประสบการณ์การทำงาน', edu: 'ประวัติการศึกษา', skills: 'ทักษะ', projects: 'โครงการและผลงาน', certs: 'ใบรับรองและรางวัล', langs: 'ภาษา', act: 'กิจกรรมและความเป็นผู้นำ', contact: 'ติดต่อ', present: 'ปัจจุบัน' }
  };
  // Editor labels (portal UI language — translated by i18n.js)
  var LABELS = { summary: 'Professional summary', exp: 'Work experience', edu: 'Education', skills: 'Skills', projects: 'Projects & portfolio', certs: 'Certifications & awards', langs: 'Languages', act: 'Activities & leadership' };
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
      ['group', 'Category', 'text', 'e.g. Technical, Design, Tools'], ['items', 'Skills (separate with commas)', 'text', 'e.g. Figma, Adobe Illustrator, HTML/CSS']] },
    projects: { add: 'Add project', title: ['name', 'role'], fields: [
      ['name', 'Project name', 'text', 'e.g. ConWork'], ['role', 'Your role', 'text', 'e.g. UX/UI Designer'],
      ['link', 'Link (optional)', 'text', 'e.g. github.com/you/project'], ['start', 'Start date', 'month'], ['end', 'End date', 'month'], ['current', 'Ongoing', 'check'],
      ['bullets', 'What you did and the result (one per line)', 'area', 'Tools used, your contribution and the outcome', 1]] },
    certs: { add: 'Add certificate or award', title: ['name', 'issuer'], fields: [
      ['name', 'Certificate / award name', 'text', 'e.g. Google Data Analytics Certificate'], ['issuer', 'Issued by', 'text', 'e.g. Google / Coursera'],
      ['date', 'Date', 'month'], ['cred', 'Credential ID or URL (optional)', 'text', '']] },
    langs: { add: 'Add language', title: ['name', 'level'], fields: [
      ['name', 'Language', 'text', 'e.g. English'], ['level', 'Level (CEFR)', 'level']] },
    act: { add: 'Add activity', title: ['title', 'org'], fields: [
      ['title', 'Role / activity', 'text', 'e.g. President'], ['org', 'Organisation / club', 'text', 'e.g. Student Union'],
      ['start', 'Start date', 'month'], ['end', 'End date', 'month'], ['current', 'Ongoing', 'check'],
      ['bullets', 'Details (one per line)', 'area', '', 1]] }
  };
  var ENTRY_KEYS = ['exp', 'edu', 'skills', 'projects', 'certs', 'langs', 'act'];
  var FONTS = {
    garamond: "'EB Garamond', Garamond, Sarabun, serif",
    times: "Tinos, 'Times New Roman', Times, Sarabun, serif",
    arial: "Arimo, Arial, Helvetica, Sarabun, sans-serif",
    calibri: "Carlito, Calibri, Sarabun, sans-serif"
  };
  var PAPER = { a4: { w: 793.7, h: 1122.5, margin: '18mm', css: 'A4' }, letter: { w: 816, h: 1056, margin: '0.75in', css: 'letter' } };

  function blankCV(s) {
    var d = { v: 2, tpl: 'classic', font: 'garamond', size: '10.5', paper: 'a4', cvlang: 'en', accent: '#1F3A5F', photo: null, showPhoto: false,
      vis: 'company', consent: false,
      p: { name: '', headline: '', email: '', phone: '', location: '', link: '', web: '', summary: '' },
      order: ['summary', 'exp', 'edu', 'skills', 'projects', 'certs', 'langs', 'act'], hidden: {} };
    ENTRY_KEYS.forEach(function (k) { d[k] = []; });
    if (s) { d.p.name = s.name || ''; d.p.email = s.email || ''; }
    return d;
  }
  function loadCV(s) {
    var d = store('ruby.cv');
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

    function saveNow() {
      try { localStorage.setItem('ruby.cv', JSON.stringify(draft)); $('#save-state').textContent = 'Saved · ' + hm(Date.now()); }
      catch (e) { $('#save-state').textContent = 'Could not save — the photo may be too large.'; }
      var p = draft.p, filled = ['name', 'headline', 'email', 'summary'].filter(function (k) { return p[k]; }).length + (draft.exp.length || draft.edu.length ? 1 : 0);
      store('ruby.cv.completion', Math.round(filled / 5 * 100));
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
    var SEGS = [['#tpls', 'data-tpl', 'tpl'], ['#fonts', 'data-font', 'font'], ['#sizes', 'data-size', 'size'], ['#papers', 'data-paper', 'paper'], ['#cvlangs', 'data-cvlang', 'cvlang'], ['#accents', 'data-accent', 'accent']];
    SEGS.forEach(function (g) { bindSeg(g[0], g[1], g[2], g[2] === 'paper' ? setPage : null); paintSeg(g[0], g[1], g[2]); });
    function setPage() { var pp = PAPER[draft.paper]; $('#cv-page').textContent = '@page{size:' + pp.css + ';margin:' + pp.margin + '}'; }

    /* ---------- personal ---------- */
    $$('[data-p]').forEach(function (input) {
      var k = input.getAttribute('data-p');
      input.value = draft.p[k] || '';
      input.addEventListener('input', function () { draft.p[k] = input.value; changed(); });
    });

    /* ---------- photo ---------- */
    function paintPhoto() {
      var t = $('#photo-thumb');
      t.style.backgroundImage = draft.photo ? 'url(' + draft.photo + ')' : '';
      t.textContent = draft.photo ? '' : 'No photo';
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
      return '<details class="panel panel-ed" id="ed-' + k + '" data-panel="' + k + '"' + (list.length ? '' : '') + ' style="scroll-margin-top:16px">' +
        '<summary><span>' + LABELS[k] + '</span><span class="cnt">' + list.length + '</span></summary><div class="pbody">' +
        list.map(function (it, i) {
          return '<div class="ent"><div class="ent-head"><strong>' + esc(entryTitle(k, it)) + '</strong>' +
            '<button type="button" class="ent-btn" data-act="up" data-k="' + k + '" data-i="' + i + '" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="ent-btn" data-act="down" data-k="' + k + '" data-i="' + i + '" aria-label="Move down"' + (i === list.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="ent-btn del" data-act="del" data-k="' + k + '" data-i="' + i + '" aria-label="Delete entry">✕</button></div>' +
            '<div class="fgrid">' + SCHEMA[k].fields.map(function (f) { return fieldHTML(k, i, f, it); }).join('') + '</div></div>';
        }).join('') +
        '<button type="button" class="btn btn-ghost btn-sm add-ent" data-act="add" data-k="' + k + '">+ ' + SCHEMA[k].add + '</button>' +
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
      if (act === 'add') { list.push({}); paintPanels(k, true); changed(); return; }
      if (act === 'del') { if (!confirm(RubyPrefs.lang() === 'th' ? 'ลบรายการนี้?' : 'Delete this entry?')) return; list.splice(i, 1); }
      if (act === 'up' && i > 0) { var t = list[i - 1]; list[i - 1] = list[i]; list[i] = t; }
      if (act === 'down' && i < list.length - 1) { var t2 = list[i + 1]; list[i + 1] = list[i]; list[i] = t2; }
      paintPanels(k); changed();
    });

    /* ---------- section order ---------- */
    function paintSections() {
      $('#sec-list').innerHTML = draft.order.map(function (k, i) {
        var hid = !!draft.hidden[k];
        return '<div class="sec-row"><span style="flex:1" class="' + (hid ? 'off' : '') + '">' + LABELS[k] + '</span>' +
          '<button type="button" data-move="' + i + '" data-dir="-1" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" data-move="' + i + '" data-dir="1" aria-label="Move down"' + (i === draft.order.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button type="button" data-hide="' + k + '" aria-pressed="' + !hid + '" style="font-weight:650;min-width:72px">' + (hid ? 'Hidden' : 'Shown') + '</button></div>';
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

    /* ---------- visibility ---------- */
    $('#vis').addEventListener('click', function (e) {
      var b = e.target.closest('[data-vis]'); if (!b) return;
      draft.vis = b.getAttribute('data-vis'); paintVis(); changed();
    });
    $('#consent').addEventListener('change', function () { draft.consent = this.checked; paintVis(); changed(); });
    function paintVis() {
      $$('[data-vis]').forEach(function (b) { var on = b.getAttribute('data-vis') === draft.vis; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      $('#public-box').hidden = draft.vis !== 'public';
      $('#consent').checked = !!draft.consent;
      $('#need-consent').hidden = !!draft.consent;
    }

    /* ---------- preview ---------- */
    function paintPreview() {
      var el = $('#cv');
      el.className = 'sheet tpl-' + draft.tpl + (draft.paper === 'letter' ? ' letter' : '');
      el.style.setProperty('--cv-font', FONTS[draft.font] || FONTS.garamond);
      el.style.setProperty('--cv-size', draft.size + 'pt');
      el.style.setProperty('--cv-accent', draft.accent);
      el.setAttribute('lang', draft.cvlang);
      el.innerHTML = renderCV(draft, { preview: true });
      fit();
      $('#pv-label').textContent = (draft.paper === 'letter' ? 'US LETTER' : 'A4') + ' · ' + ({ garamond: 'GARAMOND', times: 'TIMES NEW ROMAN', arial: 'ARIAL', calibri: 'CALIBRI' })[draft.font] + ' · ' + draft.size + ' PT';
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
      var mPx = draft.paper === 'letter' ? 72 : 68, usable = pp.h - 2 * mPx, content = h - 2 * mPx;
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
          localStorage.setItem('ruby.cv', JSON.stringify(d)); location.reload();
        } catch (e) { $('#save-state').textContent = RubyPrefs.lang() === 'th' ? 'ไฟล์นี้ไม่ใช่ไฟล์สำรอง CV' : 'This file is not a CV backup.'; }
        input.value = '';
      };
      r.readAsText(f);
    });
    $('#reset-cv').addEventListener('click', function () {
      if (!confirm(RubyPrefs.lang() === 'th' ? 'ล้างข้อมูล CV ทั้งหมดในเบราว์เซอร์นี้? ย้อนกลับไม่ได้ (ควร Export backup ก่อน)' : 'Clear all CV data in this browser? This cannot be undone (export a backup first).')) return;
      try { localStorage.removeItem('ruby.cv'); } catch (e) {}
      location.reload();
    });

    setPage(); paintPhoto(); paintPanels(); paintSections(); paintVis(); paintPreview();
    if (location.hash) { var tgt = $(location.hash); if (tgt) { if (tgt.tagName === 'DETAILS') tgt.open = true; tgt.scrollIntoView(); } }
    $('#save-state').textContent = store('ruby.cv') ? 'Saved automatically in this browser' : 'Start filling in — your CV saves automatically';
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
        return '<div class="e">' + row('<strong>' + ph(it.name, th ? 'ชื่อโครงการ' : 'Project name') + '</strong>' + (it.role ? ' <span class="e-sub">· ' + esc(it.role) + '</span>' : ''), range(it)) +
          (it.link ? '<p>' + esc(it.link) + '</p>' : '') + bullets(it.bullets) + '</div>'; }).join(''); },
      certs: function () { return d.certs.map(function (it) {
        return '<div class="e">' + row('<strong>' + ph(it.name, th ? 'ชื่อใบรับรอง' : 'Certificate') + '</strong>' + (it.issuer ? ' — ' + esc(it.issuer) : ''), mon(it.date)) +
          (it.cred ? '<p>' + esc(it.cred) + '</p>' : '') + '</div>'; }).join(''); },
      langs: function () { var l = d.langs.filter(function (it) { return it.name; });
        if (!l.length) return '';
        if (d.tpl === 'twocol') return l.map(function (it) { return '<p class="sk-line"><strong>' + esc(it.name) + '</strong>' + (lvl(it.level) ? ' — ' + esc(lvl(it.level)) : '') + '</p>'; }).join('');
        return '<p>' + l.map(function (it) { return '<strong>' + esc(it.name) + '</strong>' + (lvl(it.level) ? ' (' + esc(lvl(it.level)) + ')' : ''); }).join('; ') + '</p>'; },
      act: function () { return d.act.map(function (it) {
        return '<div class="e">' + row('<strong>' + ph(it.title, th ? 'บทบาท' : 'Role') + '</strong>' + (it.org ? ', <span class="e-sub">' + esc(it.org) + '</span>' : ''), range(it)) + bullets(it.bullets) + '</div>'; }).join(''); }
    };
    function sec(k) {
      if (d.hidden[k]) return '';
      var body = R[k](); if (!body) return '';
      return '<section class="cv-sec"><h2>' + L[k] + '</h2>' + body + '</section>';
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
  function initPortfolio() {
    var d = loadCV(session()), p = d.p, root = $('#pf');
    var th = RubyPrefs.lang() === 'th';
    function mon(v) { if (!v) return ''; var a = v.split('-'); return new Date(Number(a[0]), Number(a[1]) - 1, 1).toLocaleDateString(RubyPrefs.locale(), { month: 'short', year: 'numeric' }); }
    function range(it) { return [mon(it.start), it.current ? (th ? 'ปัจจุบัน' : 'Present') : mon(it.end)].filter(Boolean).join(' – '); }
    function lines(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^\s*[-•*·]\s*/, '').trim(); }).filter(Boolean); }
    function href(u) { u = String(u || '').trim(); if (!u) return ''; return /^https?:\/\//i.test(u) ? u : 'https://' + u; }
    var VIS = { private: ['Private', 'b-mute'], company: ['Company only', 'b-info'], public: [d.consent ? 'Public' : 'Public — waiting for consent', d.consent ? 'b-ok' : 'b-warn'] }[d.vis] || ['Company only', 'b-info'];
    $('#pf-vis').innerHTML = '<span class="badge ' + VIS[1] + '">' + VIS[0] + '</span>';

    if (!p.name && !p.headline && !d.exp.length && !d.projects.length) {
      root.innerHTML = '<div class="panel" style="padding:40px 28px;display:flex;flex-direction:column;gap:14px;align-items:flex-start"><h2 class="h3">Your portfolio is empty</h2><p class="body">Fill in your CV first. This page is built from the same information.</p><a class="btn btn-primary btn-sm" href="resume.html">Open CV builder</a></div>';
      return;
    }
    var links = [p.link, p.web].filter(Boolean).map(function (u) { return '<a class="chip" href="' + esc(href(u)) + '" target="_blank" rel="noopener">' + esc(u.replace(/^https?:\/\//, '')) + '</a>'; }).join('');
    var html = '<section class="panel pf-hero">' +
      (d.photo ? '<img class="pf-photo" src="' + d.photo + '" alt="">' : '<span class="avatar pf-photo" aria-hidden="true">' + esc((p.name || '?').trim().split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase()) + '</span>') +
      '<div style="display:flex;flex-direction:column;gap:8px;min-width:0"><h2 class="h2" style="font-size:clamp(28px,3.4vw,44px)">' + esc(p.name) + '</h2>' +
      (p.headline ? '<p class="lead" style="margin:0">' + esc(p.headline) + '</p>' : '') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">' + (p.location ? '<span class="chip">' + esc(p.location) + '</span>' : '') + (p.email ? '<a class="chip" href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a>' : '') + links + '</div></div></section>';
    if (p.summary) html += '<section class="panel pf-sec"><h3 class="h4">About</h3><p class="body" style="white-space:pre-line">' + esc(p.summary) + '</p></section>';
    if (d.projects.length) html += '<section class="pf-sec-plain"><h3 class="h4">Projects</h3><div class="pf-grid">' + d.projects.map(function (it) {
      var l = lines(it.bullets);
      return '<article class="panel pf-card"><p class="micro mono">' + esc(range(it)) + '</p><h4 class="h4" style="margin:0">' + esc(it.name || '') + '</h4>' + (it.role ? '<p class="small" style="margin:0;font-weight:600">' + esc(it.role) + '</p>' : '') +
        (l.length ? '<ul class="pf-ul">' + l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        (it.link ? '<a class="link-arrow" href="' + esc(href(it.link)) + '" target="_blank" rel="noopener" style="margin-top:auto">' + (th ? 'ดูผลงาน' : 'View project') + '</a>' : '') + '</article>';
    }).join('') + '</div></section>';
    function timeline(title, list, a, b) {
      if (!list.length) return '';
      return '<section class="panel pf-sec"><h3 class="h4">' + title + '</h3>' + list.map(function (it) {
        var l = lines(it.bullets);
        return '<div class="pf-tl"><p class="micro mono">' + esc(range(it)) + '</p><div><p style="margin:0;font-weight:700">' + esc(it[a] || '') + '</p><p class="small" style="margin:2px 0 0">' + esc([it[b], it.location].filter(Boolean).join(' · ')) + '</p>' +
          (l.length ? '<ul class="pf-ul">' + l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div></div>';
      }).join('') + '</section>';
    }
    html += timeline('Experience', d.exp, 'title', 'org');
    html += timeline('Education', d.edu, 'school', 'degree');
    var sk = d.skills.filter(function (s) { return s.items; });
    if (sk.length) html += '<section class="panel pf-sec"><h3 class="h4">Skills</h3>' + sk.map(function (s) {
      return '<div style="display:flex;flex-direction:column;gap:8px">' + (s.group ? '<p class="micro mono" style="margin:0">' + esc(s.group) + '</p>' : '') + '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
        s.items.split(',').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return '<span class="chip">' + esc(x) + '</span>'; }).join('') + '</div></div>';
    }).join('') + '</section>';
    html += timeline('Activities & leadership', d.act, 'title', 'org');
    var extra = '';
    if (d.certs.length) extra += '<div style="display:flex;flex-direction:column;gap:10px"><p class="micro mono" style="margin:0">Certifications &amp; awards</p>' + d.certs.map(function (c) { return '<p style="margin:0"><strong>' + esc(c.name || '') + '</strong>' + (c.issuer ? ' — ' + esc(c.issuer) : '') + (c.date ? ' <span class="small">· ' + esc(mon(c.date)) + '</span>' : '') + '</p>'; }).join('') + '</div>';
    var lg = d.langs.filter(function (l) { return l.name; });
    if (lg.length) extra += '<div style="display:flex;flex-direction:column;gap:10px"><p class="micro mono" style="margin:0">Languages</p>' + lg.map(function (l) { var lv = l.level === '' || l.level == null ? '' : (th ? LEVELS_TH : LEVELS)[Number(l.level)]; return '<p style="margin:0"><strong>' + esc(l.name) + '</strong>' + (lv ? ' — ' + esc(lv) : '') + '</p>'; }).join('') + '</div>';
    if (extra) html += '<section class="panel pf-sec pf-2">' + extra + '</section>';
    root.innerHTML = html;
  }

  /* ================================================================== ADMIN */
  var GROUPS = [
    ['Attendance', [['attendance.own', 'Own attendance — check in/out, history'], ['attendance.team.view', 'View team attendance'], ['attendance.export', 'Export attendance reports'], ['attendance.edit', 'Correct attendance records']]],
    ['Company finance', [['finance.view', 'View financial overview'], ['finance.reports', 'View & export financial reports'], ['finance.records.manage', 'Create / edit / delete transactions'], ['finance.receipts.upload', 'Upload supporting documents']]],
    ['Professional profile', [['profile.own.edit', 'Edit own profile & CV'], ['profile.company.view', 'View “company only” profiles'], ['profile.publish', 'Publish public portfolio (with consent)']]],
    ['Administration', [['users.manage', 'Manage team members'], ['roles.manage', 'Manage roles & permissions'], ['announcements.post', 'Post announcements'], ['system.settings', 'System settings']]]
  ];
  function initAdmin() {
    var main = $('#admin-main'), tpl = $('#admin-template').innerHTML;
    var working, members;
    function paint() {
      if (!can('roles.manage')) { deny(main, 'roles.manage'); return; }
      main.innerHTML = tpl;
      working = perms();
      members = store('ruby.members') || { A: 'admin', B: 'exec', C: 'finance', D: 'member' };
      paintMatrix(); paintMembers(); paintLog(); bind();
      if (location.hash) { var t = $(location.hash); if (t) t.scrollIntoView(); }
    }
    function dirty(on) { $('#dirty').hidden = !on; if (on) $('#saved').hidden = true; }
    function paintMatrix() {
      var names = ['Administrator', 'Executive', 'Finance Team', 'Team Member'];
      $('#mx-body').innerHTML = GROUPS.map(function (g) {
        return '<tr class="grp"><td colspan="5">' + g[0] + '</td></tr>' + g[1].map(function (p) {
          return '<tr><td><div style="display:flex;flex-direction:column"><span style="font-weight:600">' + p[1] + '</span><span class="mono" style="color:var(--ink-3);font-size:11px">' + p[0] + '</span></div></td>' +
            working[p[0]].map(function (v, ri) {
              var locked = p[0] === 'roles.manage' && ri === 0;
              return '<td><input type="checkbox" data-perm="' + p[0] + '" data-ri="' + ri + '"' + (v ? ' checked' : '') + (locked ? ' disabled' : '') + ' aria-label="' + esc(p[1]) + ' — ' + names[ri] + '"></td>';
            }).join('') + '</tr>';
        }).join('');
      }).join('');
    }
    function paintMembers() {
      var rows = [['A', '[Member A]', '[Department X]', 'Active', 'b-ok'], ['B', '[Member B]', '[Department X]', 'Active', 'b-ok'], ['C', '[Member C]', '[Department Y]', 'Invited', 'b-mute'], ['D', '[Member D]', '[Department Y]', 'Active', 'b-ok']];
      $('#mem-body').innerHTML = rows.map(function (m) {
        return '<tr><td><span style="display:flex;gap:10px;align-items:center"><span class="avatar" style="width:30px;height:30px;font-size:11px">' + m[0] + '</span>' + m[1] + '</span></td><td>' + m[2] + '</td><td><select class="r-input" data-member="' + m[0] + '" aria-label="Role for ' + m[1] + '" style="min-height:36px;padding:4px 10px;font-size:13px;width:auto">' +
          ROLE_KEYS.map(function (r) { return '<option value="' + r + '"' + (members[m[0]] === r ? ' selected' : '') + '>' + ROLES[r] + '</option>'; }).join('') +
          '</select></td><td><span class="badge ' + m[4] + '">' + m[3] + '</span></td></tr>';
      }).join('');
    }
    function paintLog() {
      var colors = { Roles: 'b-ruby', Finance: 'b-warn', Attendance: 'b-info', Security: 'b-mute' };
      $('#log-list').innerHTML = (store('ruby.audit') || SEED_LOG).map(function (l) {
        return '<div class="log"><span class="mono" style="color:var(--ink-3);flex:none;width:92px">' + esc(l.t) + '</span><span style="flex:1"><strong>' + esc(l.who) + '</strong> ' + esc(l.what) + '</span><span class="badge ' + (colors[l.area] || 'b-mute') + '">' + esc(l.area) + '</span></div>';
      }).join('');
    }
    function bind() {
      $('#mx-body').addEventListener('change', function (e) {
        var c = e.target.closest('[data-perm]'); if (!c) return;
        working[c.getAttribute('data-perm')][Number(c.getAttribute('data-ri'))] = c.checked ? 1 : 0; dirty(true);
      });
      $('#mem-body').addEventListener('change', function (e) {
        var s = e.target.closest('[data-member]'); if (!s) return;
        members[s.getAttribute('data-member')] = s.value; dirty(true);
      });
      $('#discard').addEventListener('click', function () { paint(); });
      $('#reset-defaults').addEventListener('click', function () { working = JSON.parse(JSON.stringify(DEFAULT_PERMS)); paintMatrix(); dirty(true); });
      $('#save').addEventListener('click', function () {
        // Replace with: PUT /api/admin/roles (server re-checks roles.manage and writes an audit entry)
        store('ruby.perms', working); store('ruby.members', members);
        audit('updated role permissions', 'Roles');
        dirty(false); $('#saved').hidden = false; paintLog(); renderSidebar();
      });
    }
    initRoleSwitch(paint);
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
      $('#pf-avatar').textContent = initials(d.name || res.user.email);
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
  }

  /* ================================================================== boot */
  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.getAttribute('data-page');
    if (page === 'login') { initLogin(); return; }
    if (page === 'signup') { initSignup(); return; }
    if (!session()) { location.replace('login.html?expired=1'); return; }   // client-side route guard (demo)
    renderSidebar();
    ({ dashboard: initDashboard, attendance: initAttendance, finance: initFinance, resume: initResume, portfolio: initPortfolio, admin: initAdmin, profile: initProfile }[page] || function () {})();
  });
})();
