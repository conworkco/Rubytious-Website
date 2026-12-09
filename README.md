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

## Language (TH / EN) and theme (light / dark)
- The switch buttons are in the top nav, the portal sidebar and the corner of the login page. The choice is remembered in the browser.
- First visit opens in Thai; theme follows the device (dark mode if the device uses it). A visitor’s own choice is remembered.
- Thai text lives in `assets/js/i18n-th.js` as `"English text": "ข้อความไทย"`. When you change English copy in the HTML, update the matching key, or that text stays English in Thai mode.
- Theme colors are CSS variables in `assets/css/rubytious.css`, in `:root` for light and `html[data-theme="dark"]` for dark.

## After changing CSS or JS: bump the version
Every page loads its CSS and JS as `…rubytious.css?v=20261209y`. When you change a CSS or JS file,
change that version so browsers download the new file instead of a cached copy.
Run this in the project folder with a new value:
```
perl -pi -e 's/\?v=[0-9a-z]+/?v=NEWVERSION/g' *.html portal/*.html
```
