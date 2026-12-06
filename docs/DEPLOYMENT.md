# NEXORA — Deployment & operations

**Current production deployment:** <https://nexora-six-gilt-31.vercel.app>
(Vercel, Next.js 15 App Router) with PostgreSQL in Supabase, schema `nexora`.
`/api/v1/health` on that URL reports `engine: "postgres"`, `schema: "nexora"`.

This document separates what is verified from what is not.

---

## 1. Pre-flight checks

```bash
npm ci --no-audit --no-fund
npm run typecheck
npm test
npm run db:migrate
npm run db:seed      # only against an empty database; skips when members exist
npm run build
npm run dev &        # then, against the running server:
npm run smoke
```

Required Node version: **24** (the operational scripts import `src/lib/db.ts` directly, which relies on
Node's built-in TypeScript type stripping).

`npm run smoke` drives real HTTP: health, landing page, auth gate, login, dashboard, feed,
opportunities, people search, cross-origin rejection, the honest AI/billing "not configured"
responses, data export and the admin RBAC gate. It passes against both the local dev server and the
deployed URL (`SMOKE_BASE_URL=https://…`).

---

## 2. Environment

| Variable | Required | Notes |
| --- | --- | --- |
| `APP_URL` | yes in production | Public https origin, no trailing slash. Used for verification/reset and checkout return URLs. |
| `DATABASE_URL` | yes in production | Supabase Postgres. Use the **session pooler on port 5432** (`aws-0-<region>.pooler.supabase.com`), because the app relies on a session-level `search_path`. Username is `<role>.<project-ref>`. |
| `NEXORA_DB_SCHEMA` | recommended | Schema owned by the application. Defaults to `nexora`; migrations create it when missing. |
| `NEXORA_PGLITE_DIR` | local only | Used when `DATABASE_URL` is empty. |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` | for AI | Any OpenAI-compatible endpoint. |
| `FALLBACK_*` | optional | Secondary provider used when the primary errors or times out. |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_*` | for billing | Test keys until the business is ready for live mode. |
| `STRIPE_WEBHOOK_SECRET` | for billing | Without it, webhook events are rejected with 400. |
| `RESEND_API_KEY`, `MAIL_FROM` | for email | Without it, links go to the server log and the UI says delivery is not configured. |

Secrets belong in the platform's secret manager, never in the repository. `.env.local` is gitignored;
the scripts load it with `node --env-file-if-exists=.env.local`.

---

## 3. Deploy to Vercel

The project is linked (`.vercel/project.json`) to the `trilok4` team.

```bash
npx vercel env add DATABASE_URL production    # paste the session-pooler URL
npx vercel env add NEXORA_DB_SCHEMA production
npx vercel env add APP_URL production         # https://<production-alias>
npx vercel deploy --prod
```

### Automatic deploys from GitHub

The project is linked to <https://github.com/Trilok1207/nexora> with production branch `main`.
Any push to `main` builds and promotes a production deployment; other branches and pull requests get
preview deployments. The existing production alias does not change, so the live URL keeps working.

```bash
git push origin main     # Vercel builds automatically; watch Deployments in the dashboard
```

Then verify, in this order:

```bash
curl -s https://<alias>/api/v1/health        # engine "postgres", schema "nexora"
SMOKE_BASE_URL=https://<alias> npm run smoke  # 20/20
```

`next.config.ts` marks `pg` and `@electric-sql/pglite` as server-external and traces `db/migrations/**`
into the server bundle, so migrations run inside the serverless function on first request.

### Docker (alternative)

```bash
docker build -t nexora .
docker run -d --name nexora -p 3100:3100 \
  -e APP_URL=https://your-domain.example \
  -e DATABASE_URL='postgresql://…' \
  -e NEXORA_DB_SCHEMA=nexora \
  nexora
```

There is no local database volume any more: the container talks to the same Postgres database.

---

## 4. Reverse proxy, TLS and custom domain

Front the app with a TLS-terminating proxy (Vercel does this automatically; Caddy/nginx otherwise):

```
your-domain.example {
  reverse_proxy 127.0.0.1:3100
  header {
    Strict-Transport-Security "max-age=31536000; includeSubDomains"
  }
}
```

Checklist:
1. DNS `A`/`AAAA` record points at the host.
2. Certificate issued and auto-renewing.
3. `APP_URL` matches the public origin exactly.
4. `X-Forwarded-For` and `X-Forwarded-Proto` are set by the proxy (the app reads the former for rate limits).
5. Session cookies are `Secure` because `NODE_ENV=production`.

---

## 5. Database operations

- Migrations live in `db/migrations/NNNN_name.sql`, are Postgres DDL, and are applied in filename order
  exactly once (tracked in `schema_migrations`). They also run automatically on first connection.
- The application role (`nexora_app`) is least-privilege: it owns the `nexora` schema and nothing else.
  Its default `search_path` is set at the role level, and each connection sets it in the startup packet.
  It cannot create schemas in the shared database, so `migrate()` only issues `CREATE SCHEMA` when the
  schema is genuinely missing.
- **Backups:** use Supabase's automated backups and point-in-time recovery. Before a manual migration,
  take an on-demand backup and test a restore into a scratch project.
- **Inspect:** the Supabase SQL editor or `psql "$DATABASE_URL"` with `SET search_path TO nexora`.
- Do not run migrations against a live database without a fresh backup.

### Notes on the port

Callers still write `?` placeholders; `toPostgresSql()` rewrites them to `$1…$n` and upgrades `LIKE`
to `ILIKE`. Timestamps are ISO-8601 `TEXT` (produced by `to_char(now() AT TIME ZONE 'utc', …)`), and
booleans stay `INTEGER 0/1`, so string ordering and JSON shapes are unchanged from the original schema.
Counts and sums are read as numbers through `pg` type parsers.

Move rate limiting to Redis before running more than one instance.

---

## 6. Stripe setup

1. Create test-mode products/prices for Pro, AI Premium, Recruiter (and Enterprise if sold self-serve).
2. Set `STRIPE_SECRET_KEY` and each `STRIPE_PRICE_*`.
3. Add a webhook endpoint at `https://your-domain.example/api/v1/billing/webhook` for:
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.
   Enable the customer portal in the Stripe dashboard so `POST /api/v1/billing/portal` can return a
   session (card updates, invoices, cancellation).
4. Put the signing secret in `STRIPE_WEBHOOK_SECRET`; the handler verifies signatures and a 5-minute
   timestamp tolerance before touching the database.
5. Test with `stripe trigger checkout.session.completed` and a real test-card checkout.
6. Only after those pass should live keys be considered.

Until Stripe keys are configured, `/api/v1/billing/checkout` returns 503 with `setupRequired: true`.
**Payments are never simulated.**

**Razorpay is not implemented.** Do not claim India payment support until a signed server-side
integration and its webhook exist.

---

## 7. AI provider setup

Set an OpenAI-compatible key and model. The gateway:

- 45-second timeout, bounded `max_tokens`, one retry against the optional fallback provider.
- Records model, provider, token counts, cost estimate and latency per run in `agent_runs`.
- Enforces the member's plan quota (`free` 10/day, `pro` 100, `ai_premium` 500, `recruiter` 200,
  `enterprise` 2000) before any call.
- Stops serving if the key is missing, returning 503 with `setupRequired: true`.

Monitor `agent_runs` for spend. There is no hard platform-wide budget cap yet; add one before
opening registration to the public.

---

## 8. CI/CD

`.github/workflows/ci.yml` runs install → typecheck → tests → migrate+seed on a throwaway database →
production build, against the bundled PGlite engine (no database secrets in CI).

Vercel is linked to <https://github.com/Trilok1207/nexora> (production branch `main`), so a push to
`main` triggers the production build. `npx vercel deploy --prod` remains available for emergency
manual deploys from a working copy.

---

## 9. Monitoring and health

- `/api/v1/health` returns process uptime, database engine/schema, migration count, member count and
  capability flags (AI, billing, email). Use it for liveness and a shallow readiness check.
- These signals need wiring before launch: error tracking (e.g. Sentry), structured request logs,
  database size and backup age, AI spend per day, failed webhook counter.
- Admin console (`/admin`) shows moderation queue, AI usage by agent and the audit log.

---

## 10. Security checklist before public launch

- [ ] Rotate every key that was used during development (database password, session signing inputs).
- [ ] Force HTTPS + HSTS at the proxy.
- [ ] Add a Content-Security-Policy (not currently set beyond frame/nosniff/referrer/permissions).
- [ ] Move rate limiting to Redis if running more than one instance.
- [ ] Add a platform-wide AI spend cap and abuse alerts.
- [ ] Confirm backups restore successfully on a clean host.
- [ ] Complete a DPIA for AI processing; publish retention periods and a DPA template.
- [ ] Add integration tests covering auth, cross-tenant access and billing webhooks.
