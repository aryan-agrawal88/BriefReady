# Production deployment

## Deployment shape

`compose.yaml` builds the Vite frontend as static assets, serves them with
Nginx, proxies `/api/` and `/admin/` to Django/Gunicorn, and stores Django data
in PostgreSQL 16. The API and database have no published host ports; only the
Nginx port is bound to loopback by default. A trusted TLS-terminating reverse
proxy must serve the public hostname and forward `X-Forwarded-Proto: https`.
Do not expose the compose web port directly to the public internet.

The migration job runs Django migrations and `collectstatic` once before the
API service starts. For deployments with more than one API replica, run this
job once as a release step before scaling the API.

## Configure secrets and environment

1. Copy `.env.production.example` to `.env.production`; the latter is ignored
   by Git and excluded from Docker build contexts.
2. Set `DJANGO_SECRET_KEY` from the hosting platform's secret manager. For a
   one-time local value, generate it with:

   ```powershell
   & 'D:\path\to\python.exe' -c "import secrets; print(secrets.token_urlsafe(64))"
   ```

   Do not commit the generated value, put it in a frontend `VITE_*` variable,
   or pass it as a command-line argument.
3. Set `DJANGO_ALLOWED_HOSTS` to the exact public hostname and
   `CSRF_TRUSTED_ORIGINS` to its `https://` origin. `CORS_ALLOWED_ORIGINS` is
   blank for the same-origin Nginx setup.
4. Set a unique `DB_PASSWORD`. Compose injects it into PostgreSQL and Django;
   the database has no published host port.
5. Leave `GEMINI_API_KEY` blank to keep Gemini unavailable and preserve local
   analysis. If enabling the optional provider, inject the key through a
   hosting secret manager and only into the Django service. It is not needed
   by the frontend or database.

The template's `DB_SSLMODE` is blank for the private Compose network. Set
`DB_SSLMODE=require` when connecting to a managed PostgreSQL provider that
requires TLS. `DB_CONN_MAX_AGE` controls Django's persistent connection reuse.

## Start the deployment

Install Docker Engine and the Docker Compose v2 plugin, configure the
environment above, and ensure the TLS proxy forwards the public host and
`X-Forwarded-Proto: https`. The proxy must be the only trusted source of that
header because Django is configured to trust it.

```powershell
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production ps
docker compose --env-file .env.production logs --tail 100 api web migrate
```

The included Nginx listener is HTTP on a loopback-only port. TLS certificates,
renewal, domain DNS, firewall policy, PostgreSQL backups, and monitoring are
provided by the hosting platform/operator; they are not provisioned by this
repository. Nginx access logs intentionally omit request paths because share
tokens are carried in shared-link URLs; configure the external TLS proxy to
redact those paths too. Do not set `SECURE_HSTS_INCLUDE_SUBDOMAINS` or
`SECURE_HSTS_PRELOAD` unless every affected hostname is served exclusively over
HTTPS.

The Nginx container renders its config template at startup. Compose defaults
`NGINX_PORT` to `80` and `API_UPSTREAM` to `api:8000`. For a platform that
provides a dynamic listener port or a differently named internal API service,
set those environment variables to the assigned port and reachable API
hostname/port. The Compose host port mapping remains loopback-only and should
not be used as a public PaaS listener.

## Production settings and checks

- `DJANGO_DEBUG=False` is the production value. Django refuses to start without
  `DJANGO_SECRET_KEY` when debug is disabled.
- `SECURE_SSL_REDIRECT`, secure session/CSRF cookies, content-type sniff
  protection, and frame denial are enabled by default outside debug mode.
- `SECURE_HSTS_SECONDS` defaults to one year in production. HSTS subdomains and
  preload are explicit opt-ins because they affect unrelated hostnames.
- Cross-origin and CSRF trusted origins default to empty in production; supply
  only origins actually used. Same-origin deployment needs no CORS allowlist.
- PostgreSQL is selected when `DB_NAME` is set. SQLite remains the local/test
  fallback. `DB_SSLMODE` is passed to psycopg as `sslmode`.
- `CSRF_COOKIE_HTTPONLY=False` is intentional: the same-origin frontend reads
  the CSRF cookie to send the required `X-CSRFToken` header. Session cookies
  remain HttpOnly by Django's default.

Before release, run `python manage.py check --deploy` with the production
environment, run migrations, and validate PostgreSQL connectivity and backups
in the target hosting environment. Django's deploy check may warn about HSTS
subdomains/preload; enable those only after confirming the domain-wide HTTPS
conditions above.

## Optional live Gemini validation

No live provider call is required for deployment. To validate the optional
path safely, use a non-production project and a test message with no personal
or confidential data:

1. Inject a temporary Gemini key into the Django service using the platform's
   secret manager. Never enter it in browser devtools, frontend settings,
   source files, command history, logs, or this repository.
2. Confirm local analysis works with the key unset first.
3. Enable the UI's Gemini opt-in for the unchanged test message. Verify the
   browser calls only the BriefReady `/api/analysis/analyze/` endpoint and the
   response is still subjected to Citation Lock. Do not log request bodies.
4. Confirm the provider request remains stateless (`store=False`) and the key
   is absent from frontend bundles and browser network responses.
5. Remove the key and repeat local analysis; local operation must remain
   available. The optional provider path should report an explicit
   not-configured error rather than fabricate an empty successful result.

Current validation uses mocked provider responses. A live API key has not been
configured or used.
