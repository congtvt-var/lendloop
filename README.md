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

```text
convex/
├── domain/          # DomainError hierarchy, core enums/validators, NotificationFactory
├── lib/             # Clerk auth resolver, HMAC WebhookSigner, dates, RBAC guards, text helpers
├── services/        # Pure Query/Command/Automation services & HTTP webhook handlers
├── repositories/    # Read/write Convex database adapters implementing repository ports
├── schema.ts        # Tables & secondary indexes sharing single-source validators
├── users.ts         # Thin Convex entrypoints delegating to UserQuery/CommandService
├── tools.ts         # Thin Convex entrypoints delegating to ToolQuery/CommandService
├── loans.ts         # Thin Convex entrypoints delegating to Loan/Automation services
├── webhooks.ts      # Outbound signed HTTP dispatcher recording failures cleanly on loans
└── http.ts          # Signed n8n HTTP endpoints

src/
├── hooks/           # Dashboard data hook separating queries/mutations from views
├── types/           # Backend-derived FunctionReturnType aliases (zero drift/casts)
├── lib/             # Module-scoped Convex client, error formatter, UI icon/time helpers
└── components/      # Modular accessible UI (layout, tools, loans, admin, ui)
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
2. **Backend-Enforced RBAC (`convex/lib/auth.ts`, `convex/lib/validation.ts`):** Every query and mutation checks `ctx.auth.getUserIdentity()`, resolves the Convex `users` record, and enforces ownership/role guards (`assertCanUpdateTool`, `assertCanDeleteTool`, `assertCanDecideLoan`, `assertCanMarkReturned`, `assertAdmin`). Client code cannot pass `role` or user IDs to bypass checks.
3. **Overlap & Double-Booking Prevention:** Loan creation and approvals re-verify tool availability and inclusive date overlaps inside atomic Convex mutations, automatically declining conflicting pending requests upon approval.
4. **Bidirectional HMAC-SHA256 Signatures & Replay Protection (`convex/lib/security.ts`):**
   - Both directions compute `sha256=<hex>` over `${timestamp}.${canonicalPayload}` using Web Crypto / Node `crypto`.
   - Verification uses constant-time byte comparison and rejects requests older/newer than **5 minutes (300 seconds)**.
   - Exported n8n workflow JSONs contain **zero secrets** — everything resolves from environment variables.
5. **Idempotent Write-Backs:** Every outbound notification and daily overdue reminder carries a deterministic `idempotencyKey` (`overdue-reminder:<loanId>:<YYYY-MM-DD>`). Convex indexes keys in `automationEvents` so retries never duplicate reminder records or timestamps.
6. **Visible Failure Handling:** Convex retries transient webhook delivery errors (`3x` exponential backoff) and logs failed delivery states on the loan; n8n HTTP Request nodes retry `3x` and route unhandled errors to `LendLoop - Error Handler`.

---

## What I Would Change to Run This in Production

1. **Secret Management & Key Rotation:** Store `LENDLOOP_WEBHOOK_SECRET` and third-party webhook keys in AWS Secrets Manager / Doppler with dual-key rotation support (accepting `current` + `previous` HMAC keys during zero-downtime key rollovers).
2. **Clerk Webhook Sync (Svix):** Subscribe to Clerk `user.created` / `user.updated` / `user.deleted` webhooks (verified via Svix signatures) instead of relying solely on client-triggered `syncCurrentUser` on sign-in.
3. **Managed n8n + Network Hardening:** Deploy n8n behind HTTPS/TLS with private VPC or IP allowlisting, database-backed PostgreSQL state (instead of local SQLite volume), and dedicated queue-mode workers for horizontal scaling.
4. **Outbox / Dead-Letter Queue (DLQ) for Notifications:** Persist failed webhook dispatches into a Convex dead-letter table with an admin retry UI and Slack/PagerDuty paging.
5. **Abuse Prevention & Rate Limiting:** Add per-user/IP rate limits on `/webhooks/n8n/*` HTTP actions and `requestBorrow` mutations (using `@convex-dev/rate-limiter` or edge WAF).
6. **Observability & Audit Retention:** Ship structured request traces and error telemetry to Sentry and Datadog/OpenTelemetry, with immutable retention policies on `automationEvents`.
