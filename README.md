# LendLoop

**Borrow what you need. Lend what you don’t.**

LendLoop is a neighborhood tool-lending board built with Next.js (App Router), TypeScript, Clerk, Convex, and self-hosted n8n workflows.

---

## Architecture Overview

```text
+-----------------------+        Clerk JWT         +-------------------------------+
|  Next.js App Router   | -----------------------> |            Convex             |
|  (React + Tailwind)   |  Queries & Mutations     |  - Schema + Indexes           |
|  - Public Board       | <----------------------- |  - Server-side RBAC Guards    |
|  - Neighbor Portal    |   Minimal Projections    |  - HTTP Router (/webhooks/*)  |
|  - Admin Panel        |                          +---------------+---------------+
+-----------------------+                                          |
                                          Outbound HMAC Webhook    |   Signed GET +
                                          (X-LendLoop-Signature)   |   Idempotent Write-back
                                                                   v
                                                   +-------------------------------+
                                                   |        n8n (Docker)           |
                                                   |  1. Request Notification      |
                                                   |  2. Overdue Reminders (Cron)  |
                                                   |  3. Error Handler Workflow    |
                                                   +-------------------------------+
```

### Core Features

- **Public Read-Only Board (`/`, signed out):** Displays only available tools' **name** and **category**. No owner names, IDs, emails, or descriptions leave the server (`tools.listPublicAvailable`). Wired to Clerk's `"Sign in to lend or borrow"` CTA.
- **Authenticated Experience:**
  - Browse all tools with live availability (`Available` / `Borrowed`), category filters, search, and `Trusted Lender` badges.
  - Create, edit, and delete **own** listings (`My listings`).
  - Submit date-ranged borrow requests (`Browse tools` -> `Request borrow`), inspect sent requests (`My requests`), and approve/decline/mark returned on incoming requests (`Incoming requests`).
  - Displays recent automation status directly on each loan card (e.g., `"Reminder sent 2 days ago"`, `"Notification delivered 5 minutes ago"`).
- **Role-Based Access Control (`admin` vs. `user`):**
  - Enforced inside every Convex query and mutation (never only in UI).
  - `admin` can remove any listing, inspect all platform loans, and grant/revoke `Trusted Lender` badges.
  - `user` can mutate only their own listings and loans involving their own tools.

---

## Local Setup

### Prerequisites

- **Node.js** 20+ (tested on Node 22)
- **Docker** & **Docker Compose** (for self-hosted n8n)
- **Clerk** account ([dashboard.clerk.com](https://dashboard.clerk.com))
- **Convex** account (`npx convex dev`)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Clerk + Convex Authentication

1. Create a Clerk application in the Clerk Dashboard.
2. In Clerk, open **JWT Templates** -> **New template** -> select **Convex** (keep default name `convex`) and copy the **Issuer URL** (`CLERK_JWT_ISSUER_DOMAIN`).
3. Copy `.env.example` to `.env.local` (and `.env` for Docker Compose variable substitution):

```bash
cp .env.example .env.local
openssl rand -hex 32   # Use output for LENDLOOP_WEBHOOK_SECRET
openssl rand -hex 16   # Use output for N8N_ENCRYPTION_KEY
```

4. Fill in `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_JWT_ISSUER_DOMAIN` inside `.env.local`.

### 3. Initialize Convex Backend

Run Convex dev to link/create a dev deployment (this populates `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` in `.env.local`):

```bash
npx convex dev
```

Copy the resulting `CONVEX_SITE_URL` (ending in `.convex.site`) into `CONVEX_HTTP_SITE_URL` in `.env`, and set the Convex server environment variables:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN "https://your-clerk-domain.clerk.accounts.dev"
npx convex env set LENDLOOP_WEBHOOK_SECRET "<your-64-char-hex-secret>"
npx convex env set N8N_REQUEST_NOTIFICATION_WEBHOOK_URL "http://localhost:5678/webhook/lendloop-request-event"
```

> **Note on local n8n -> Convex Cloud networking:**  
> Because Convex Cloud runs remotely while Docker n8n runs on your laptop, `CONVEX_HTTP_SITE_URL` is reachable by n8n out of the box (`n8n -> Convex`), whereas outbound triggers (`Convex Cloud -> localhost:5678`) require exposing port `5678` via a tunnel (e.g. `ngrok http 5678` or `cloudflared tunnel --url http://localhost:5678`) and setting `N8N_REQUEST_NOTIFICATION_WEBHOOK_URL` to the HTTPS tunnel URL. Alternatively, run `npx convex dev --local` when available.

### 4. Start Self-Hosted n8n via Docker Compose

Ensure `.env` has `N8N_ENCRYPTION_KEY`, `LENDLOOP_WEBHOOK_SECRET`, and `CONVEX_HTTP_SITE_URL` set, then start n8n:

```bash
cp .env.local .env
docker compose up -d
```

Open n8n at [http://localhost:5678](http://localhost:5678) and import the three exported workflows from `n8n/workflows/`:

1. `n8n/workflows/error-handler.json` — Activate first.
2. `n8n/workflows/request-notification.json` — In **Workflow Settings -> Error Workflow**, select `LendLoop - Error Handler`, then activate.
3. `n8n/workflows/overdue-reminders.json` — In **Workflow Settings -> Error Workflow**, select `LendLoop - Error Handler`, then activate.

No secrets exist in the JSON files; n8n reads `$env.LENDLOOP_WEBHOOK_SECRET`, `$env.CONVEX_HTTP_SITE_URL`, and optional notification webhooks injected by `docker-compose.yml`.

### 5. Run the Next.js App & Verify Tests

```bash
npm run dev
```

Run tests, coverage (100% enforced threshold on core domain, RBAC, security, HTTP handlers, and services), typechecks, and production build checks anytime:

```bash
npm test
npm run test:coverage
npm run typecheck
npm run build
```

### Project Structure

Dependencies point inward: `domain` depends on nothing, `application` depends only on `domain` and its own ports, and `adapters`/`integrations` implement the outside world.

```text
convex/
├── domain/              # Pure rules, no Convex runtime: dates, loan state machine,
│                        #   RBAC policies, validation limits, notifications, identity
├── application/         # Use cases: Query and Command services per aggregate, plus ports.ts
├── integrations/        # HMAC signing, canonical requests, webhook delivery policy,
│                        #   loan notification dispatch, inbound n8n HTTP handlers
├── adapters/convex/     # Convex implementations of ports + composition.ts (the only wiring point)
├── validators.ts        # Convex validators generated from domain constants
├── schema.ts            # Tables and indexes
├── users.ts             # Entrypoints: parse args, call composition, return results
├── tools.ts
├── loans.ts             # Also parses raw n8n loan ids at the boundary
├── webhooks.ts          # Scheduled delivery action (thin wiring)
└── http.ts              # Signed n8n HTTP routes (thin wiring)

src/
├── hooks/               # Dashboard data hook separating queries and mutations from views
├── types/               # Backend-derived FunctionReturnType aliases (no drift, no casts)
├── lib/                 # Convex client, error formatting, categories, date/time formatting
└── components/          # Accessible UI: layout, tools, loans, admin, providers, ui
```

### Promoting or Demoting an Admin User

`users.role` in Convex DB is the **single authoritative runtime source of truth**. Client mutations cannot assign or escalate roles. Promote or demote a signed-in user exclusively via the internal-only Convex CLI mutation:

```bash
npx convex run users:setRoleInternal '{"email":"neighbor@example.com","role":"admin"}'
# Demote back to regular user:
npx convex run users:setRoleInternal '{"email":"neighbor@example.com","role":"user"}'
```

---

## Security & Data-Minimization Decisions

1. **Strict Public Projection (`tools.listPublicAvailable`):** Unauthenticated visitors receive strictly `{ _id, name, category }`. Owner IDs, display names, emails, conditions, and descriptions are stripped inside Convex before serialization.
2. **Backend-Enforced RBAC (`convex/adapters/convex/auth.ts`, `convex/domain/policies.ts`):** Every query and mutation checks `ctx.auth.getUserIdentity()`, resolves the Convex `users` record, and enforces ownership/role guards (`assertCanUpdateTool`, `assertCanDeleteTool`, `assertCanDecideLoan`, `assertCanMarkReturned`, `assertAdmin`). The policies are pure functions and are unit-tested. Client code cannot pass `role` or user IDs to bypass checks.
3. **Overlap & Double-Booking Prevention:** Loan creation and approvals check inclusive date overlaps inside a single serializable Convex mutation, so concurrent requests cannot both succeed. Approving a request automatically declines any pending request that overlaps its dates. An overdue loan that has not been returned keeps blocking the tool through today (see *Domain Rules*).
4. **Bidirectional HMAC-SHA256 Signatures & Replay Protection (`convex/integrations/hmac.ts`, `convex/integrations/canonicalRequest.ts`):**
   - Both directions compute `sha256=<hex>` over `${timestamp}.${canonicalPayload}` using Web Crypto (`crypto.subtle`) in Convex, Next.js and Node.
   - Verification uses `crypto.subtle.verify`, which is constant-time by specification, and rejects timestamps older or newer than **5 minutes (300 seconds)**.
   - The `GET` canonical request covers the path and the sorted query string, so `?today=` cannot be changed without invalidating the signature. Parameters are ordered by UTF-16 code units, not by locale, so every runtime produces the same string.
   - Exported n8n workflow JSONs contain **zero secrets** — everything resolves from environment variables.
5. **Idempotent Write-Backs:** Every outbound notification and daily overdue reminder carries a deterministic `idempotencyKey` (`overdue-reminder:<loanId>:<YYYY-MM-DD>`). Convex indexes keys in `automationEvents` so retries never duplicate reminder records or timestamps.
6. **Visible Failure Handling:** Convex retries only transient webhook failures (network errors, `429`, and `5xx`) with exponential backoff, and does not retry permanent `4xx` responses. Any failed or skipped delivery is written to the loan's audit trail. n8n HTTP Request nodes retry `3x` and route unhandled errors to `LendLoop - Error Handler`.

---

## Domain Rules

- **Availability is derived, never stored.** A tool is *borrowed today* only when an approved loan has started on or before today (`startDate <= today`). A future reservation does not make the tool unavailable now, so a neighbor can still book non-overlapping dates. A `tools` document has no status field, so it can never disagree with its loans.
- **Loan state machine (`convex/domain/loanRules.ts`):** `pending → approved | declined | cancelled`, `approved → returned | cancelled`. `declined`, `returned` and `cancelled` are terminal.
- **Overdue loans still occupy the tool.** An approved loan past its end date, and not yet returned, blocks new requests through today.
- **Removing a listing** cancels every open loan (pending or approved) and emits a `loan.cancelled` notification to each borrower. A tool a borrower currently has can only be removed by an admin, because the item must be recovered first. Removal never marks a loan `returned`, because that would falsify history.
- **Time zones:** the server accepts a start date as early as UTC-12 "today", so neighbors in western time zones are never rejected. The UI computes its date picker from the browser's local date.

## n8n Contract

| Direction | Endpoint or event | Signed canonical payload |
|---|---|---|
| Convex → n8n | `POST` notification webhook, events `loan.requested`, `loan.approved`, `loan.declined`, `loan.returned`, `loan.cancelled`, `loan.withdrawn` | Raw JSON body |
| n8n → Convex | `GET /webhooks/n8n/overdue-loans` | `GET:/webhooks/n8n/overdue-loans` plus `?k=v` (sorted) when the query is present |
| n8n → Convex | `POST /webhooks/n8n/automation-ack` | Raw JSON body |

The shared golden tests in `tests/integrations/n8nWorkflowParity.test.ts` check that the n8n code nodes produce signatures the Convex verifier accepts.

## Schema Migration (required before deploying this version)

This version removes the `tools.status` field and two loan indexes (`by_status`, `by_tool`) in favor of `by_status_start`. Convex rejects documents that contain fields outside the schema, so an existing deployment must clean up first:

1. Confirm the field exists: `npx convex data tools --limit 5`.
2. Remove `status` from existing tool documents with a one-off internal mutation (`ctx.db.patch(id, { status: undefined })`), or by re-creating the data.
3. Deploy with `npx convex deploy`. The new index `loans.by_status_start` is built automatically.

A fresh dev deployment (`npx convex dev`) needs none of these steps.

---

## What I Would Change to Run This in Production

1. **Secret Management & Key Rotation:** Store `LENDLOOP_WEBHOOK_SECRET` and third-party webhook keys in AWS Secrets Manager / Doppler with dual-key rotation support (accepting `current` + `previous` HMAC keys during zero-downtime key rollovers).
2. **Clerk Webhook Sync (Svix):** Subscribe to Clerk `user.created` / `user.updated` / `user.deleted` webhooks (verified via Svix signatures) instead of relying solely on client-triggered `syncCurrentUser` on sign-in.
3. **Managed n8n + Network Hardening:** Deploy n8n behind HTTPS/TLS with private VPC or IP allowlisting, database-backed PostgreSQL state (instead of local SQLite volume), and dedicated queue-mode workers for horizontal scaling.
4. **Outbox / Dead-Letter Queue (DLQ) for Notifications:** Persist failed webhook dispatches into a Convex dead-letter table with an admin retry UI and Slack/PagerDuty paging.
5. **Abuse Prevention & Rate Limiting:** Add per-user/IP rate limits on `/webhooks/n8n/*` HTTP actions and `requestBorrow` mutations (using `@convex-dev/rate-limiter` or edge WAF).
6. **Observability & Audit Retention:** Ship structured request traces and error telemetry to Sentry and Datadog/OpenTelemetry, with immutable retention policies on `automationEvents`.
