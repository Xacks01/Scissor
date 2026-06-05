# Scissor — Production-Grade URL Shortener & Analytics Platform

Scissor is a secure, analytics-focused URL shortening platform built using a modern SaaS tech stack. It delivers edge redirects, real-time analytics aggregation, client-side customizable QR code downloads, and a programmatic REST API with hashed API key authentication.

---

## 🏗️ Architecture Overview

The platform uses a unified feature-based architecture to scale logic across the frontend and backend:

```mermaid
graph TD
    Client[React Frontend / Public Client] -- "Edge Redirect /r/:slug" --> HttpAction[Convex HTTP Actions Router]
    Client -- "Clerk Auth Token" --> ConvexBackend[Convex Serverless Functions]
    Client -- "API Key Bearer Token" --> HttpAction
    
    HttpAction -- "Verify Key" --> KeyStore[(apiKeys Table)]
    HttpAction -- "Log Click & Parse UA" --> ClickStore[(clickEvents Table)]
    HttpAction -- "Fetch Target" --> LinkStore[(links Table)]
    HttpAction -- "HTTP 302/301 Redirect" --> Client
    
    ConvexBackend -- "CRUD Actions" --> LinkStore
    ConvexBackend -- "Aggregate" --> ClickStore
    
    CronJob[Convex Cron Scheduler] -- "Hourly Scan" --> LinkStore
```

---

## 🛠️ Folder Structure

The codebase is organized using a scalable feature-first module layout:

```text
src/
├── app/                  # Application router and entrypoints
├── components/           # General UI components (Button, Input, Card, Modal, Badge)
├── features/             # Business modules
│   ├── auth/             # Clerk auth configurations and route guards
│   ├── links/            # URL shortening form and validation rules
│   ├── analytics/        # Recharts live analytics metric dashboards
│   ├── qr/               # Customizable QR code generator and client-side downloads
│   ├── dashboard/        # Link tables, filters, search, and bulk operations
│   └── settings/         # API key generation and management
├── hooks/                # Global React hooks (useCopyToClipboard)
├── layouts/              # Global AppLayout shell
├── services/             # Observability services (Sentry, PostHog integrations)
├── test/                 # Test files (Unit, Component, Setup configuration)
├── types/                # Types declarations
└── utils/                # Helper tools
convex/                   # Serverless Database and API actions
├── _generated/           # Local Convex type stubs for clean Vite compiler output
├── schema.ts             # Database tables, indexing definitions
├── crons.ts              # Background link expiration intervals
├── links.ts              # Links queries & mutations
├── users.ts              # Clerk profile synchronization mutations
├── apiKeys.ts            # Key hashes and validation helpers
└── http.ts               # HTTP actions (Redirect engine, REST API router)
```

---

## 📦 Database Schema Design

Convex enforces typescript schema checks on all tables:

1. **`links`**: Stores slug configurations, redirect types, and timestamps.
   - *Indexes*: `slug` (unique lookup), `userId` (listing), `createdAt`, `status`, `expiresAt`.
2. **`clickEvents`**: Records visitor statistics (location, browser, operating system, device type, masked IP hash).
   - *Indexes*: `linkId` (analytics join), `timestamp` (time ranges).
3. **`users`**: Synced Clerk user data and tier information.
   - *Indexes*: `clerkUserId` (unique lookup).
4. **`apiKeys`**: Stored SHA-256 key hashes for developer programmatic access.
   - *Indexes*: `keyHash` (auth lookups), `userId` (revocations).
5. **`blockedDomains`**: Cached abuse domain blocklist.
   - *Indexes*: `domain` (blacklist matching).

---

## 🚀 Environment Variables

Copy `.env.example` to create your local `.env`:

```bash
cp .env.example .env
```

| Variable | Description |
| :--- | :--- |
| `VITE_APP_URL` | Base frontend URL (e.g. `http://localhost:5173`) |
| `VITE_CONVEX_URL` | Convex serverless endpoint |
| `CONVEX_DEPLOYMENT` | Convex deployment signature |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk auth publishable signature |
| `CLERK_SECRET_KEY` | Clerk server-side private key |
| `ANALYTICS_SECRET` | Custom hashing salt for private analytics matching |
| `BLOCKLIST_SOURCE_URL` | Domain list source (e.g. StevenBlack host file) |
| `VITE_SENTRY_DSN` | Sentry instrumentation endpoint (optional) |
| `VITE_POSTHOG_KEY` | PostHog events tracker public token (optional) |

---

## 💻 Local Development

Follow these steps to run Scissor locally:

1. **Install Dependencies**:
   ```bash
   pnpm install
   ```

2. **Initialize Convex Dev Engine**:
   In a separate terminal, launch Convex development dev loop to sync schemas and establish types:
   ```bash
   npx convex dev
   ```

3. **Start Development Frontend**:
   ```bash
   pnpm dev
   ```

---

## 🧪 Testing

We run unit, integration, and E2E specs:

### Unit & Component Tests (Vitest)
Executes all unit (validation, slug collision, expiry) and component (forms, dashboards, copy buttons) tests:
```bash
pnpm test
```

### End-to-End Tests (Playwright)
Validates page interactions, QR code downloads, redirects, and deletions:
```bash
# Install browsers if first run
npx playwright install

# Run E2E test suite
pnpm test:e2e
```

---

## ☁️ Production Deployment

### 1. Convex Deployment
Deploy backend tables and HTTP routes to Convex Cloud:
```bash
npx convex deploy
```
*Make sure to configure `CLERK_SECRET_KEY` and other credentials inside the Convex Dashboard under settings.*

### 2. Vercel Frontend
Connect the repository to Vercel and input the required environment variables. Vercel automatically detects the Vite config and deploys the frontend globally.
