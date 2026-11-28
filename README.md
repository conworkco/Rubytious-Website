# Rubytious — Website & Team Portal (HTML / CSS / JavaScript)

Plain HTML, CSS and vanilla JavaScript. No build step and no frameworks.
To see it, open `index.html` in a browser, or serve the folder (for example `python3 -m http.server`).

## Structure
```
index.html  about.html  work.html  case-study.html  team.html  contact.html   ← public website
portal/login.html  dashboard.html  attendance.html  finance.html  resume.html  admin.html  ← Team Portal
assets/css/rubytious.css   ← design system + all page styles
assets/js/site.js          ← nav, footer, mobile menu, Our Work filter, contact form, case-study TOC
assets/js/portal.js        ← portal: demo sign-in, roles/permissions, sidebar, every portal screen
assets/img/                ← logo crops (artwork unchanged); original: assets/Logo rubytious.png
```

## Editing content
- Text in `[square brackets]`, often shown with a dashed red outline, is placeholder content.
  Replace it with real information.
- Email, phone, address, social links and the footer description are set once in `SITE` at the top of `assets/js/site.js`.
- Navigation items are in `PAGES` in `site.js`.
- Contact form: set `action="..."` on `<form id="contact-form">` to your server endpoint.
  With `#`, the form only pretends to send.

## Team Portal — prototype only
Sign-in, roles, attendance, finance records and CV drafts are stored in the browser (sessionStorage/localStorage).
This lets every screen be clicked through, but it is **not secure**. Before real use, connect a backend for:
- Authentication: sign-in, password reset, session expiry, httpOnly cookies.
- Server-side permission checks on every API route. Use the same permission keys as `DEFAULT_PERMS` in `portal.js`.
- A database: users, roles, role_permissions, attendance, transactions, profiles and audit_log.
- Private file storage for photos and receipts.
- An email service.
- PDF export. The current Download PDF button uses print-to-PDF with A4 print CSS.

All finance figures are sample data and are labeled as such in the UI.
