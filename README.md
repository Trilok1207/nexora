# NEXORA — The Intelligent Network for Human Potential

A working AI-native professional network: evidence-backed identities, a Human Capability Graph,
explainable matching, opportunities, collaboration workspaces, communities, a source-backed
knowledge hub, twelve AI agents behind a provider-independent gateway, and plan entitlements.

This repository is the **functional foundation**, built to be extended — not a set of static screens.

**Live deployment:** <https://nexora-six-gilt-31.vercel.app> — Next.js on Vercel, PostgreSQL in
Supabase (schema `nexora`). Sign in with any demo account below.

---

## 1. Quick start

```bash
# Node 24 is required (the scripts import the TypeScript data layer directly).
npm install
npm run db:migrate     # applies db/migrations/*.sql
npm run db:seed        # realistic demo dataset (fictional people and companies)
npm run dev            # http://127.0.0.1:3100
```

Production build:

```bash
npm run typecheck && npm test && npm run build && npm start
```

### Demo accounts

All seeded members share the password **`NexoraDemo123`**.

| Email | Role | Plan | Notes |
| --- | --- | --- | --- |
| `aarav@nexora.demo` | platform admin | AI Premium | Full admin console at `/admin` |
| `lena@nexora.demo` | member | Pro | Designer, design systems |
| `diego@nexora.demo` | member | AI Premium | ML engineer, Atlas project |
| `priya@nexora.demo` | org admin | Enterprise | Helix Institute |
| `kwame@nexora.demo` | org admin | Pro | Sankofa Mobility founder |
| `sofia@nexora.demo` | recruiter | Recruiter | Publishes Northwind roles |
| `yuki@nexora.demo` | member | Free | Systems engineer |
| `maya@nexora.demo` | member | Pro | Climate researcher |

Seed data is illustrative only. It is not claimed to describe real people or organisations.

---

## 2. What actually works

Everything below is wired to the database and enforced server-side.

**Identity & auth**
- Registration, login, logout, HTTP-only session cookies (hashed tokens, revocable), scrypt password hashing.
- Email verification and password reset tokens (single-use, expiring). Without an email provider the
  link is written to the server log and the UI says delivery is not configured.
- Profile editing, visibility (`public` / `connections` / `private`), open-to, website, headline, bio.
- Skills with level + evidence URL/note; evidence is stored as "submitted" and never auto-marked verified.
- Password change (signs out other sessions), consent toggles, JSON data export, password-confirmed deletion.

**Social graph**
- Feed with four views (for you, following, knowledge, saved), pagination, composer for text/link/question/insight.
- Insight posts require at least one source; sources render as outbound links.
- Likes, comments, bookmarks, follows, connection requests with accept/decline, notifications.
- Discovery: full-text-ish search over names, headlines, bios and skills, plus explainable recommendations.

**Opportunities**
- Searchable/filterable marketplace (type, remote, query), detail pages, application with cover note.
- Real match score and honest gap list from your evidenced skills; monthly application quotas by plan.
- Publishing gated to recruiters and organisation owners/admins/recruiters (server-checked).
- Recruiter pipeline: status transitions (reviewing → shortlisted → accepted/rejected) with applicant notifications.

**Collaboration**
- Projects with public/private visibility, tasks, task status cycling, member roles.
- Complementary team suggestions computed from skills the team does not yet cover.
- Invitations with explicit accept/decline; private projects are hidden from non-members.

**Communities & knowledge**
- Public/private communities, membership, member roles, per-community discussion feed.
- Knowledge hub: insights and structured questions with source chains and evidenced-skill signals.

**Messaging**
- Direct conversations, unread counts, read state, notification on new messages.
- Start a conversation from any profile (private profiles block it).

**AI**
- 12 agents: Personal Assistant, Identity, Skill Intelligence, Networking, Opportunity, Matching,
  Research, Collaboration, Career, Content, Trust & Safety, Enterprise.
- Central gateway: any OpenAI-compatible provider, optional fallback provider, 45s timeout, per-run
  token and cost accounting, per-plan daily quota, permission-scoped context, approvals flagged per agent.
- Controlled memory: last ~40 turns per member/agent in `assistant_messages`.
- **If no provider key exists the API returns 503 and the UI shows a setup card — it never fabricates an answer.**

**Billing**
- Five plans with enforced entitlements (AI quota, connections, projects, applications, talent search, analytics).
- Real Stripe Checkout session creation and signed webhook handling
  (`checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`,
  `invoice.payment_failed`) for plan, period, cancellation and payment state.
- Stripe customer portal (`POST /api/v1/billing/portal`) for card updates, invoices and cancellation.
- Enterprise/custom plans use a sales-assisted request form stored in `plan_requests` and reviewed in the
  admin console; nothing is charged and no plan changes before webhook confirmation.
- **Without Stripe credentials checkout returns 503 and nothing simulates a successful payment.**

**Organisations**
- Workspaces with owner/admin/recruiter/member roles, profile editing, member invitations that the
  invitee accepts or declines, role changes, removal and audit entries.
- Organisation applicants analytics plus a CSV export guarded by role and the Recruiter/Enterprise plan.
- Admin verification badge for organisations; closed roles stop accepting applications.

**Admin**
- Moderation queue with resolve/dismiss + notes, member role/plan management, audit log,
  AI usage and spend by agent, gateway/billing configuration status.

---

## 3. Stack — what was used and what changed

| Area | Requested | Implemented here | Why |
| --- | --- | --- | --- |
| Frontend | Next.js, React, TS, Tailwind, shadcn/ui | Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3.4, hand-built accessible primitives | No shadcn dependency needed; the same token/primitive approach without extra runtime |
| Backend | NestJS/FastAPI microservices | Next.js server actions + versioned route handlers in one modular monolith | Spec says start modular, avoid premature microservices |
| Database | PostgreSQL | **PostgreSQL** — Supabase in production (`pg` pool), bundled PGlite (WASM Postgres) locally when `DATABASE_URL` is unset; migration-managed | One dialect everywhere; no local Postgres server required |
| Cache | Redis | In-process limiter (`src/lib/rate-limit.ts`), documented | Single instance; Redis needed before horizontal scaling |
| Vector search | Qdrant/pgvector | Deterministic capability-graph scoring in SQL | Embeddings require a model provider; matching stays explainable without it |
| Graph DB | Neo4j "when justified" | Relational joins over the same graph | Not justified at this dataset size; one less service to run |
| AI | LangGraph + providers | Custom agent registry + gateway + grounded context runtime | Explicit, typed, bounded; no orchestration framework dependency |
| Payments | Stripe + Razorpay | Stripe Checkout + webhooks; Razorpay **not implemented** | No Razorpay credentials or SDK integration were built |
| Mobile | React Native + Expo | **Not built** | Out of scope for this foundation; web is responsive with the specified bottom navigation |
| Media | S3-compatible uploads | URL-based media/link fields only; **no upload pipeline** | Avoids unverified storage claims |

### Database engine

PostgreSQL is the system of record. `src/lib/db.ts` keeps one SQL dialect and two engines:

- **PostgreSQL** through `pg` whenever `DATABASE_URL` is set — this is what production (Supabase,
schema `nexora`) uses.
- **PGlite** (Postgres compiled to WASM) when it is unset, so the app runs fully offline in development
  and in CI without a database server or container runtime.

Callers keep writing `?` placeholders; `toPostgresSql()` rewrites them to `$1…$n` and upgrades `LIKE`
to `ILIKE` (the case-insensitive behaviour the queries were written against). Migrations are Postgres
DDL, applied once in filename order at startup and via `npm run db:migrate`. Timestamps stay ISO-8601
text so ordering and formatting are unchanged.

---

## 4. Architecture

```
nexora/
  db/migrations/          0001_init.sql, 0002_assistant_memory.sql
  scripts/                migrate.mjs, seed.mjs, db.mjs
  src/
    app/
      (marketing)/        landing, pricing, about, contact
      (auth)/             login, register, forgot/reset password, verify email
      app/                authenticated shell: dashboard, feed, discover, opportunities,
                          projects, communities, knowledge, messages, notifications,
                          assistant, settings, billing, organisations
      u/[handle]/         public profile
      org/[slug]/         public organisation profile (+ admin analytics)
      admin/              moderation, members, AI usage, audit log
      api/v1/             auth, feed, people, opportunities, ai/assistant,
                          billing/checkout, billing/webhook, account/export, health
    components/           shell, nav, ui primitives, cards, forms, assistant chat, icons
    lib/
      actions/            auth, social, network, work, account, admin, organisation, public
      ai/                 gateway.ts, agents.ts, runtime.ts
      db.ts auth.ts intelligence.ts plans.ts billing.ts mailer.ts
      validation.ts rate-limit.ts permissions.ts project-access.ts feed.ts skills.ts
  tests/                  plans, validation, text helpers
  Dockerfile .github/workflows/ci.yml
```

**Data model.** 30 tables covering users, skills, evidence, experience, education, projects, tasks,
members, connections, follows, posts, sources, comments, reactions, bookmarks, conversations, messages,
notifications, communities, memberships, opportunities, applications, organisations, org members,
subscriptions, payments, AI agents/runs, recommendations, consents, reports, audit logs, sessions,
account tokens and assistant memory. Foreign keys, CHECK constraints and indexes are declared in
`0001_init.sql`; migrations apply once in filename order at startup and via `npm run db:migrate`.

**Authorisation.** Every server action resolves the member from the session cookie and re-checks ownership
or membership in SQL — client-supplied ids are never trusted. Admin routes call `requireAdmin()`.
Organisation publishing checks the caller's role inside that organisation. Private projects and
private profiles return 404/restricted views rather than leaking existence.

**Security.** scrypt with per-user salt; hashed session tokens; HTTP-only, SameSite=Lax cookies; origin
checks on JSON APIs; Zod validation on every input; parameterised SQL; no `dangerouslySetInnerHTML`;
external links use `rel="noopener noreferrer nofollow"`; security headers in `next.config.ts`;
in-memory rate limits on auth, posting, messaging and AI; audit log for privileged actions.

---

## 5. Configuration

Copy `.env.example` to `.env.local` (already created for local use).

| Variable | Purpose | Without it |
| --- | --- | --- |
| `APP_URL` | Absolute links for verification/reset/checkout | Falls back to `http://127.0.0.1:3100` |
| `DATABASE_URL` | Postgres connection string (Supabase session pooler, port 5432) | Falls back to local PGlite in `NEXORA_PGLITE_DIR` |
| `NEXORA_DB_SCHEMA` | Schema owned by the app | `nexora` |
| `NEXORA_PGLITE_DIR` | Local PGlite data directory | `./data/pglite` |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` | Primary model provider (any OpenAI-compatible API) | AI features return 503 |
| `FALLBACK_API_KEY`, `FALLBACK_BASE_URL`, `FALLBACK_MODEL` | Secondary provider | No fallback |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_*`, `STRIPE_WEBHOOK_SECRET` | Checkout + webhook verification | Checkout returns 503 |
| `RESEND_API_KEY`, `MAIL_FROM` | Transactional email | Links logged server-side, UI says not configured |
| `CONTACT_INBOX`, `SALES_INBOX` | Recipients for contact and enterprise requests | Falls back to `hello@` / `sales@nexora.app` |

Never commit real secrets. The repository contains placeholders only.

---

## 6. API (v1)

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/health` | public | Liveness, migration count, capability status |
| POST | `/api/v1/auth/register` | public | JSON, rate-limited, sets session cookie |
| POST | `/api/v1/auth/login` | public | JSON, rate-limited, sets session cookie |
| GET | `/api/v1/feed?view=&page=&pageSize=` | session | Paginated feed |
| GET | `/api/v1/people?q=` | session | Recommendations when `q` is empty |
| GET | `/api/v1/opportunities?q=&type=&page=` | public | Open opportunities |
| POST | `/api/v1/ai/assistant` | session | `{ agent, message }`; 503 unconfigured, 429 over quota |
| POST | `/api/v1/billing/checkout` | session | Form or JSON; returns Stripe URL / 503 |
| POST | `/api/v1/billing/webhook` | Stripe signature | Applies subscription, invoice and cancellation state |
| POST | `/api/v1/billing/portal` | session | Opens the Stripe customer portal, 503 unconfigured |
| GET | `/api/v1/organisations/[slug]/applications/export` | org role + plan | CSV of applicants, handles only |
| GET | `/api/v1/account/export` | session | JSON download of the member's data |

All responses are `no-store`. Errors use `{ error, fieldErrors? }` with 4xx/5xx status codes.

---

## 7. Checks run

- `npm run typecheck` — strict TypeScript, no errors.
- `npm test` — 16 unit tests for plan entitlements, validation rules and text helpers.
- `npm run smoke` — 20 end-to-end HTTP checks against the running server: health, migrations,
  public pages, auth gate, wrong-password rejection, demo login, session cookie, dashboard render,
  feed API, opportunities API, people search, cross-origin rejection, honest AI/billing 503s,
  data export and admin role enforcement.
- `npm run build` — production build succeeded (12 static pages, all dynamic routes compiled).

Deployed at <https://nexora-six-gilt-31.vercel.app> (Vercel, Supabase Postgres). Not verified: live Stripe
checkout/webhooks/portal (no credentials), email delivery (no provider key), AI completions (no model key,
so only the 503 setup path was exercised), server actions exercised through the browser UI, and mobile layouts.

---

## 8. Known limitations / next steps

1. **Redis** — move rate limits there before running more than one instance.
2. **Email/AI/Stripe keys** — the integration code is complete, but the deployment has no provider keys, so
   checkout and agents return 503 and reset links are only logged. Add the variables in section 5 to enable them.
3. **File uploads** — S3-compatible storage with type/size validation and signed URLs.
4. **Vector search** — embeddings + pgvector/Qdrant for semantic discovery; keep deterministic
   scoring as the explainable baseline.
5. **Mobile app** — Expo client against the v1 API (the API is cookie-based; add token auth first).
6. **Razorpay** — India billing, with server-side verification and its own webhook.
7. **Trust & safety depth** — automated abuse signals, appeals, moderator notes, content takedowns.
8. **Enterprise depth** — SSO, SCIM, per-org AI budgets, data residency, audit export.
9. **Testing** — integration tests for auth, permissions, applications and billing webhooks.
10. **Observability** — structured logs, traces, error reporting, cost dashboards.
