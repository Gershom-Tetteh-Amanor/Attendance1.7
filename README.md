# University of Ghana – QR Attendance System

Full-stack web application with:
- **Frontend** — static HTML/CSS/JS (deployable anywhere)
- **Backend**  — Secured Node.js/Express API
- **Database**  — Firebase Realtime Database with strict security rules

---

## Project structure

```
frontend/
  index.html          ← Shell HTML (links all CSS and JS)
  css/
    main.css          ← Design tokens, layout, base components
    components.css    ← QR, session cards, modals, fingerprint UI
    dark.css          ← Dark mode overrides
  js/
    config.js         ← API base URL, Firebase config, UG departments
    api.js            ← Authenticated HTTP client (auto token refresh)
    modal.js          ← Custom pop-up system (replaces browser alerts)
    theme.js          ← Dark/light mode toggle + localStorage persistence
    ui.js             ← DOM helpers, form utils, department dropdowns
    auth.js           ← All login/signup flows for every role
    session.js        ← Lecturer/TA dashboard: sessions, live attendance, reports
    admin.js          ← Super admin + co-admin dashboard rendering
    student.js        ← Student check-in with fingerprint + location
    app.js            ← Bootstrap, routing, view activation
  sw.js               ← Service worker (offline caching)
  manifest.json       ← PWA manifest (UG colours)

backend/
  server.js           ← Express entry point
  .env.example        ← All environment variables documented
  package.json
  config/
    constants.js      ← UG domains, all departments, validation helpers
    firebase.js       ← Firebase Admin SDK initialiser
  middleware/
    security.js       ← Helmet, CORS, compression
    rateLimit.js      ← Per-route rate limiting
    auth.js           ← JWT verify, role guards (requireSuperAdmin etc.)
    validate.js       ← express-validator helper, XSS sanitisation
  routes/
    auth.js           ← Login, signup, token refresh for all roles
    admin.js          ← Super admin & co-admin API endpoints
    sessions.js       ← Session management, student check-in
    ta.js             ← Teaching assistant invite & management
  utils/
    crypto.js         ← bcrypt, randomToken, OTP, UID generation, HMAC
    email.js          ← Nodemailer: TA invite email with code + link
```

---

## Quick Start

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Fill in .env (Firebase, SMTP, JWT secrets, allowed origin)
npm start
```

### 2. Frontend

Edit `js/config.js`:
```js
API_BASE: 'https://your-backend-url.up.railway.app'
```
Then open `index.html` in a browser or serve with any static host.

---

## Firebase Setup (required)

1. https://console.firebase.google.com → **Add project**
2. **Build → Realtime Database → Create database** → test mode
3. **Project Settings → Service Accounts → Generate new private key**
   → save as `backend/config/serviceAccountKey.json`
4. Copy the web config into `frontend/js/config.js` (FIREBASE block)

### Realtime Database Rules

Paste into Firebase Console → Realtime Database → Rules:

```json
{
  "rules": {
    ".read":  "auth.uid === 'server'",
    ".write": "auth.uid === 'server'",
    "sessions": {
      "$id": {
        "records": { ".read": true },
        "blocked": { ".read": true }
      }
    }
  }
}
```

---

## Professional URL (no GitHub username)

### Option A — Cloudflare Pages (recommended, free)
1. Push the `frontend/` folder to a GitHub repo
2. https://dash.cloudflare.com → Pages → Connect to Git
3. Set build directory to `frontend/` (no build command needed)
4. Add a custom domain in Pages → Custom domains
   → your site is at `https://attend.ug.edu.gh` (or whatever domain you buy)

### Option B — Railway (backend + frontend together)
1. Deploy `backend/` to Railway (Node.js service)
2. Deploy `frontend/` to Railway as a static site or use Cloudflare for it
3. Set environment variables in Railway dashboard

### Option C — Render
Same as Railway. Free tier available.

---

## First-time use

1. Open the site → click **Admin**
2. You see **"Create Admin Account"** (appears **once only**)
   - Enter name, email, password → **Create admin account**
   - **This form disappears forever after this step**
3. Sign in with those credentials
4. **Unique IDs → Generate ID** → copy → send to each lecturer
5. Lecturer visits site → **Lecturer → Register** → enters ID + UG email + department
6. Students only ever scan the QR code — no login needed
7. Co-admins click **"Apply for co-admin access"** on the admin login page → super admin approves

---

## Security features

| Layer | Mechanism |
|-------|-----------|
| Passwords | bcrypt, cost factor 12 |
| API auth | JWT (RS-style secret, 8h access + 7d refresh) |
| Token refresh | Automatic via `api.js` interceptor |
| Role validation | Server-side on every endpoint (requireSuperAdmin, requireAdmin, requireLecOrTA) |
| Input validation | express-validator + XSS library on every route |
| Rate limiting | Auth: 10 req/15min · API: 60 req/min · Check-in: 200 req/min |
| Security headers | Helmet (CSP, HSTS, X-Frame-Options, Referrer-Policy) |
| CORS | Strict origin allowlist via ALLOWED_ORIGIN env variable |
| Body size limit | 50 KB max per request |
| DB writes | Backend only (no client writes to Firebase directly) |
| Super admin | One-time setup; form never shown again |
| Fingerprint | Browser fingerprint captured and stored per check-in |
| UG email | Validated server-side (.ug.edu.gh / @st.ug.edu.gh) |
| UID pool | 32^10 > 1 trillion possible IDs |

---

## All features implemented

| # | Feature |
|---|---------|
| 1 | Super admin setup hidden after first sign-up; all roles share one login form |
| 2 | Dark / light mode toggle on every screen; persisted to localStorage |
| 3 | All pop-ups use custom modal system (no browser alert/confirm/prompt) |
| 4 | Separate frontend/backend folders; CSS in 3 files; JS in 9 modules |
| 5 | Secured backend: JWT, bcrypt, Helmet, CORS, rate limiting, input validation |
| 6 | Firebase rules: server-only write access; client reads only public session data |
| 7 | Professional URL via Cloudflare Pages custom domain (no GitHub username) |
| 8 | UG-only: no institution field; department picker with all UG departments |
| 9 | UG email validation: .ug.edu.gh for lecturers, @st.ug.edu.gh for TAs |
| UG Logo | Loaded from official UG website on all auth screens and topbars |
| 10 | TA system: invite by email, unique code, 48h expiry; multi-lecturer support |
| 11 | Session conflict prevention: lecturer + TA cannot both run the same course |
| 12 | Multi-device login for all roles (JWT-based, works on any device) |
| 13 | Student fingerprint displayed on screen and stored in check-in record |
