/* Rubytious Team Portal — front-end prototype
 *
 * IMPORTANT: this file is a working UI prototype. Sign-in, roles and data live in the
 * browser (sessionStorage / localStorage) so every screen can be clicked through.
 * Browser-side checks are NOT security. Before real use, replace the `API` functions
 * below with calls to a backend that does authentication, server-side permission
 * checks on every request, and stores data in a database.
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
          '<img class="logo-blend" src="../assets/img/rubytious-mark.png?v=20261129m" alt="" width="40" height="40">' +
          '<span style="display:flex;flex-direction:column;line-height:1.15"><span style="font-family:var(--f-head);font-weight:800;font-size:15px">Rubytious</span><span style="font-size:12px;color:var(--ink-2);font-weight:550">Team Portal</span></span>' +
        '</a>' +
        '<button type="button" class="icon-btn side-toggle" aria-label="Toggle menu" aria-expanded="true" style="width:40px;height:40px">' + I.menu + '</button>' +
      '</div>' +
      '<nav aria-label="Portal" style="display:flex;flex-direction:column;gap:2px">' +
        '<p class="side-group">Overview</p>' + link('dashboard', 'dashboard.html', 'dash', 'Dashboard') +
        '<p class="side-group">Workspace</p>' + link('attendance', 'attendance.html', 'clock', 'Attendance') +
        (can('finance.view') ? link('finance', 'finance.html', 'chart', 'Company Finance', '<span class="badge b-mute" style="margin-left:auto;height:20px;font-size:10.5px;padding:0 7px">Restricted</span>') : '') +
        '<p class="side-group">My professional profile</p>' +
        link('personal', 'resume.html#personal', 'user', 'Personal Information') +
        link('resume', 'resume.html', 'doc', 'CV / Resume Builder') +
        link('portfolio', 'resume.html#visibility', 'case', 'My Portfolio') +
        link('certs', 'resume.html#sections', 'award', 'Certificates &amp; Achievements') +
        (role() === 'admin' ?
          '<p class="side-group">Administration</p>' +
          link('team', 'admin.html#members', 'team', 'Team Management') +
          link('attAdmin', 'attendance.html#team', 'cal', 'Attendance Management') +
          link('finAdmin', 'finance.html#records', 'cash', 'Financial Management') +
          link('roles', 'admin.html', 'shield', 'Roles &amp; Permissions') +
          link('system', 'admin.html#audit', 'gear', 'System Settings') : '') +
        '<p class="side-group">Account</p>' +
        link('notifications', 'dashboard.html#notifications', 'bell', 'Notifications', n ? '<span class="badge b-ruby" style="margin-left:auto;height:20px;font-size:11px;padding:0 7px">' + n + '</span>' : '') +
        link('settings', 'resume.html#personal', 'sliders', 'Settings') +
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
    $('[data-logout]', el).addEventListener('click', function () { sess('ruby.session', null); });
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
      if (pw.value.length < 8) { fieldErr(pw, 'Password must be at least 8 characters.'); bad = true; } else fieldErr(pw);
      if (bad) { (email.getAttribute('aria-invalid') ? email : pw).focus(); return; }
      var btn = $('[type=submit]', form);
      btn.disabled = true; btn.textContent = 'Signing in…';
      // DEMO ONLY — replace with: POST /api/auth/login  → server sets an httpOnly session cookie.
      setTimeout(function () {
        var name = email.value.trim().split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        sess('ruby.session', { email: email.value.trim(), name: name || 'Demo Member', role: $('#l-role').value, last: Date.now() });
        location.href = 'dashboard.html';
      }, 600);
    });
    $('#go-forgot').addEventListener('click', function () { $('#f-email').value = email.value; show('forgot'); });
    $$('[data-go-login]').forEach(function (b) { b.addEventListener('click', function () { show('login'); }); });
    $('#forgot-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = $('#f-email');
      if (!EMAIL.test(f.value.trim())) { fieldErr(f, 'Enter a valid work email.'); f.focus(); return; }
      fieldErr(f);
      // Replace with: POST /api/auth/forgot — always return the same response to avoid account enumeration.
      $('#sent-email').textContent = f.value.trim();
      show('sent');
    });
    if (/expired/.test(location.search)) { var a = $('#login-alert'); a.textContent = 'Your session expired. Please sign in again.'; a.hidden = false; }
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
  var LABELS = { summary: 'Summary', exp: 'Work experience', edu: 'Education', skills: 'Skills & expertise', projects: 'Projects & portfolio', certs: 'Certificates & achievements', act: 'Activities & responsibilities' };
  function initResume() {
    var s = session();
    var draft = store('ruby.cv') || {
      tpl: 'corporate', vis: 'company', consent: false,
      p: { name: s.name, headline: '[Professional headline]', email: s.email, phone: '[Phone]', link: '[linkedin.com/in/…]', summary: '[Two or three sentences about your focus, strengths and what you are working toward.]' },
      order: ['summary', 'exp', 'edu', 'skills', 'projects', 'certs', 'act'], hidden: {}
    };
    var dirty = false;
    function mark() { dirty = true; $('#save-state').textContent = 'Unsaved changes'; }

    // personal fields
    $$('[data-p]').forEach(function (input) {
      var k = input.getAttribute('data-p');
      input.value = draft.p[k] || '';
      input.addEventListener('input', function () { draft.p[k] = input.value; mark(); paintPreview(); });
    });

    // templates
    $('#tpls').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tpl]'); if (!b) return;
      draft.tpl = b.getAttribute('data-tpl'); mark(); paintTpl(); paintPreview();
    });
    function paintTpl() {
      $$('[data-tpl]').forEach(function (b) { var on = b.getAttribute('data-tpl') === draft.tpl; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      $('#tpl-name').textContent = $('[data-tpl="' + draft.tpl + '"] .tpl-n').textContent;
    }

    // sections order / visibility
    function paintSections() {
      $('#sec-list').innerHTML = draft.order.map(function (k, i) {
        var hid = !!draft.hidden[k];
        return '<div class="sec-row"><span style="flex:1">' + LABELS[k] + '</span>' +
          '<button type="button" data-move="' + i + '" data-dir="-1" aria-label="Move ' + LABELS[k] + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" data-move="' + i + '" data-dir="1" aria-label="Move ' + LABELS[k] + ' down"' + (i === draft.order.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button type="button" data-hide="' + k + '" aria-pressed="' + !hid + '" aria-label="' + (hid ? 'Show ' : 'Hide ') + LABELS[k] + '" style="font-weight:650">' + (hid ? 'Hidden' : 'Shown') + '</button></div>';
      }).join('');
    }
    $('#sec-list').addEventListener('click', function (e) {
      var mv = e.target.closest('[data-move]'), hd = e.target.closest('[data-hide]');
      if (mv) {
        var i = Number(mv.getAttribute('data-move')), j = i + Number(mv.getAttribute('data-dir'));
        var o = draft.order; var t = o[i]; o[i] = o[j]; o[j] = t;
        mark(); paintSections(); paintPreview();
        var again = $('[data-move="' + j + '"][data-dir="' + mv.getAttribute('data-dir') + '"]'); if (again && !again.disabled) again.focus();
      }
      if (hd) { var k = hd.getAttribute('data-hide'); draft.hidden[k] = !draft.hidden[k]; mark(); paintSections(); paintPreview(); }
    });

    // visibility
    $('#vis').addEventListener('click', function (e) {
      var b = e.target.closest('[data-vis]'); if (!b) return;
      draft.vis = b.getAttribute('data-vis'); mark(); paintVis();
    });
    $('#consent').addEventListener('change', function () { draft.consent = this.checked; mark(); paintVis(); });
    function paintVis() {
      $$('[data-vis]').forEach(function (b) { var on = b.getAttribute('data-vis') === draft.vis; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      $('#public-box').hidden = draft.vis !== 'public';
      $('#consent').checked = !!draft.consent;
      $('#need-consent').hidden = !!draft.consent;
      $('#share-link').textContent = '[portal-domain]/p/' + (draft.p.name || 'member').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    }

    // preview
    var BODY = {
      summary: function () { return '<p>' + esc(draft.p.summary) + '</p>'; },
      exp: function () { return '<div class="item"><strong>[Position] · Rubytious</strong><span class="muted">[Start] – Present</span></div><p class="muted">[Full-time] · [Key responsibilities and one measurable achievement.]</p><div class="item" style="margin-top:6px"><strong>[Position] · [Previous organisation]</strong><span class="muted">[Start] – [End]</span></div><p class="muted">[Responsibilities and achievements.]</p>'; },
      edu: function () { return '<div class="item"><strong>[Degree], [Field of study]</strong><span class="muted">[Start] – [Graduated]</span></div><p class="muted">[Institution] · [Academic achievements]</p>'; },
      skills: function () { return '<div><span class="tag">[Technical skill]</span><span class="tag">[Tool]</span><span class="tag">[Soft skill]</span><span class="tag">[Business skill]</span><span class="tag">[Area of expertise]</span></div>'; },
      projects: function () { return '<div class="item"><strong>[Project name] — [Role]</strong><span class="muted">[Duration]</span></div><p class="muted">[Description, tools used and outcome.]</p>'; },
      certs: function () { return '<div class="item"><strong>[Certificate name]</strong><span class="muted">[Issue date]</span></div><p class="muted">[Issuing organisation] · ID [optional]</p>'; },
      act: function () { return '<p class="muted">[Leadership, volunteer work, competitions, workshops or special assignments.]</p>'; }
    };
    function paintPreview() {
      var p = draft.p;
      var contact = [p.email, p.phone, p.link].filter(Boolean).map(esc).join(' · ');
      $('#cv').className = 'cv t-' + draft.tpl;
      $('#cv').innerHTML =
        '<div class="cv-head"><p class="name">' + esc(p.name) + '</p><p style="font-size:13px;font-weight:600;margin-top:6px">' + esc(p.headline) + '</p><p class="muted" style="margin-top:6px">' + contact + '</p></div>' +
        '<div class="cv-body">' + draft.order.filter(function (k) { return !draft.hidden[k]; }).map(function (k) {
          return '<div class="sec"><h3>' + LABELS[k] + '</h3>' + BODY[k]() + '</div>';
        }).join('') + '</div>';
      var filled = ['name', 'headline', 'email', 'summary', 'link'].filter(function (k) { return p[k] && !/^\[/.test(p[k]); }).length;
      store('ruby.cv.completion', Math.round(filled / 5 * 100));
    }

    $('#save-draft').addEventListener('click', function () {
      store('ruby.cv', draft); dirty = false;
      $('#save-state').textContent = 'Draft saved at ' + hm(Date.now());
    });
    $('#download-pdf').addEventListener('click', function () { window.print(); });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

    $('#photo').addEventListener('change', function () {
      var f = this.files[0], out = $('#photo-msg');
      if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5 * 1024 * 1024) { out.textContent = 'Use a JPG, PNG or WebP under 5 MB.'; out.className = 'err'; this.value = ''; return; }
      out.textContent = f.name + ' selected — uploads when the backend is connected.'; out.className = 'micro';
    });

    paintTpl(); paintSections(); paintVis(); paintPreview();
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

  /* ================================================================== boot */
  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.getAttribute('data-page');
    if (page === 'login') { initLogin(); return; }
    if (!session()) { location.replace('login.html?expired=1'); return; }   // client-side route guard (demo)
    renderSidebar();
    ({ dashboard: initDashboard, attendance: initAttendance, finance: initFinance, resume: initResume, admin: initAdmin }[page] || function () {})();
  });
})();
