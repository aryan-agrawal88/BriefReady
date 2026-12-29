# BriefReady Authentication Module (`feature/immersive-ui`)

This document describes the complete frontend and Django backend
authentication module in `frontend/src/features/auth/` and
`backend/apps/accounts/`.

## Backend API Endpoints

All unsafe endpoints enforce CSRF protection (`X-CSRFToken` header paired with
`csrftoken` cookie) and use `credentials: "include"`. Session cookies are
HTTP-only (`SESSION_COOKIE_SAMESITE = "Lax"`, `SESSION_COOKIE_SECURE = not DEBUG`).
No tokens or passwords are stored in `localStorage` or `sessionStorage`.

| Endpoint | Method | Auth / Throttle | Purpose |
| --- | --- | --- | --- |
| `/api/auth/csrf/` | `GET` | Public | Sets `csrftoken` cookie and returns `{ csrfToken }` |
| `/api/auth/register/` | `POST` | Public (`5/hour`) | Creates user + `UserProfile` (`min_length=12` + Django password validators) |
| `/api/auth/login/` | `POST` | Public (`10/min`) | Authenticates by **username or case-insensitive email**; accepts optional `remember_me` |
| `/api/auth/logout/` | `POST` | Authenticated | Invalidates server session (`204 No Content`) |
| `/api/auth/password-reset/` | `POST` | Public (`5/hour`) | Sends time-limited reset link via Django email backend; always returns generic `200 OK` |
| `/api/auth/password-reset/confirm/` | `POST` | Public (`10/hour`) | Validates `uid` + `token`, runs Django password validators, updates password, invalidates prior sessions and token |
| `/api/auth/me/` | `GET` | Authenticated | Returns current user (`403` when unauthenticated) |
| `/api/auth/profile/` | `GET`, `PATCH` | Authenticated | Reads/updates `UserProfile` |

### Key Security Properties

1. **Account enumeration prevention:** Login returns the same generic message
   (`"Invalid username/email or password."`) for invalid usernames, emails, and
   passwords. Password reset requests return the same `200 OK` message whether
   or not the email is registered (including if mail dispatch throws).
2. **One-time, time-limited reset tokens:** Uses Django's
   `default_token_generator` with `PASSWORD_RESET_TIMEOUT` (default `3600`s /
   1 hour). Updating `user.password` automatically invalidates both the used
   reset token and any existing authenticated sessions.
3. **Host-header phishing protection:** Reset URLs are constructed solely from
   `FRONTEND_BASE_URL` environment configuration — never from request `Host` or
   `Origin` headers.
4. **Session lifetime (`remember_me`):**
   - `remember_me: false` (default) → `request.session.set_expiry(0)` (expires
     on browser close).
   - `remember_me: true` → `request.session.set_expiry(SESSION_COOKIE_AGE)`
     (default 14 days via `DJANGO_SESSION_COOKIE_AGE`).
5. **Cold-reload CSRF safeguard:** `frontend/src/shared/api/auth.ts` refreshes
   the CSRF cookie before `register`, `login`, `logout`, `password-reset`, and
   `password-reset/confirm`.

## Environment Variables

See `.env.example` for the full list. Relevant auth/email variables:

- `FRONTEND_BASE_URL` — Frontend origin used in password reset emails
  (default: `http://localhost:5173`).
- `PASSWORD_RESET_TIMEOUT` — Reset token lifetime in seconds (default: `3600`).
- `DJANGO_SESSION_COOKIE_AGE` — Persistent session duration when
  `remember_me=true` (default: `1209600` = 14 days).
- `EMAIL_BACKEND` — Defaults to `console.EmailBackend` when `DJANGO_DEBUG=True`
  and `smtp.EmailBackend` when `DJANGO_DEBUG=False`.
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_USE_SSL`,
  `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_TIMEOUT`,
  `DEFAULT_FROM_EMAIL` — Production SMTP settings (never hardcoded).

## Frontend Routes

- `/` — Brief Analyzer workspace (guest mode preserved) with `SessionHeaderBar`
- `/login` — Username-or-email login, `remember_me` checkbox, password toggle,
  forgot-password link, session-expired notices
- `/register` — Account creation with live strength meter aligned to Django's
  12-character and validator rules
- `/forgot-password` — Calls `POST /api/auth/password-reset/` and displays the
  generic non-enumerating confirmation
- `/reset-password?uid=<uid>&token=<token>` — Calls
  `POST /api/auth/password-reset/confirm/`; surfaces missing/invalid/expired/reused
  token errors clearly
- `/account` — Authenticated session overview guarded by `ProtectedRoute`

## External / Deployment Requirements

- **Production SMTP delivery:** Requires deploying with real `EMAIL_HOST`,
  `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, and `DEFAULT_FROM_EMAIL` values.
  Automated tests verify email composition and delivery against Django's
  `locmem.EmailBackend` (no external SMTP server was invoked).
- **Environment alignment for `apps.analysis`:** `backend/apps/analysis/services.py`
  imports `httpx2` / `google-genai==3.12.0` (as pinned in `backend/requirements.txt`).
  Install `backend/requirements.txt` in a project virtual environment to run the
  entire backend test suite without stubbing `apps.analysis`.
- **Theme preference:** Stored locally under `localStorage["briefready-theme"]`
  (`"dark"` | `"light"`), defaulting to dark (`#08090D`).
