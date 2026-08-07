# AGENTS.md - Clockee Development Guide

## Project Overview

| Layer | Stack |
|-------|-------|
| **Backend** | Encore.go (Go 1.25.0) · monorepo with 16 services |
| **Frontend** | React 19 + TypeScript (v6) + Vite 6 (vite-plus plugin) + React Router 7 |
| **Database** | PostgreSQL per service (via Encore storage) |
| **Package Manager** | bun@1.3.12 |
| **UI** | Tailwind CSS v4, shadcn, Radix/Base UI, Lucide icons |

### Structure
```
clockee/
├── server/                          # Encore backend (16 services)
│   ├── authentication/              # OAuth, JWT, sessions, magic links, 2FA + migrations
│   ├── organizations/               # Org CRUD, onboarding, member mgmt + migrations
│   ├── scheduling/                  # Appointments, time slots + migrations
│   ├── customers/
│   ├── payments/                    # Stripe integration
│   ├── subscriptions/
│   ├── integrations/
│   ├── agents/                      # AI agents (Gemini)
│   ├── messaging/                   # Internal messaging
│   ├── notifications/
│   ├── usage/
│   └── shared/                      # Common utilities (crypto, cookie, JWT, OAuth, LLM, SMS, etc.)
├── client/
│   ├── src/
│   │   ├── generated/               # Auto-generated API client (DO NOT EDIT)
│   │   ├── routes/                  # Route definitions (public, protected, settings, account)
│   │   ├── guards/                  # auth-guard.tsx — wraps routes
│   │   ├── pages/                   # (protected)/, (onboarding)/ nested folders
│   │   ├── containers/              # Feature containers
│   │   ├── components/              # Reusable UI
│   │   ├── hooks/                   # React Query data hooks
│   │   ├── forms/                   # RHF + Zod form components
│   │   ├── providers/               # ErrorBoundary, etc.
│   │   ├── layouts/                 # Dashboard, auth, onboarding, settings, account
│   │   ├── lib/                     # api.ts, fetcher.ts, utils.ts
│   │   ├── constants/               # Route path constants
│   │   ├── contexts/
│   │   └── types/
│   └── package.json
├── server/                          # Encore backend
├── encore.app                       # App ID: clockee-3m52
├── .rules                           # LLM persona config (Corey) — DO NOT MODIFY
├── .secrets.local.cue.example       # Template for local secrets
└── .secrets.local.cue               # ← GITIGNORED, never commit
```

## Essential Commands

```bash
# Prerequisites (in 2 terminals):
encore run                          # Terminal 1 — backend
cd client && bun run gen            # Terminal 2 — regenerate API client after backend changes
bun run dev                         # Start frontend (uses vite-plus: `vp` CLI)
```

### Frontend
```bash
bun install
bun run dev              # vite dev server
bun run build            # tsc -b && vite build (typecheck + build)
bun run lint             # eslint .
bun run gen              # ancora gen client clockee-3m52 --output=./src/generated/client.ts --env=local
```

### Backend
```bash
encore run               # Run all services + local DB
encore check             # Type-check
encore test ./...        # All tests
encore test ./authentication/...  # Single service
encore db proxy          # Local PostgreSQL proxy
encore db shell authentication   # psql shell for a service's DB
encore daemon            # Restart Encore daemon if APIs don't update
```

### TypeScript (project references)
```bash
cd client && bunx tsc -b         # Full project typecheck
cd client && bunx tsc -b --noEmit  # Typecheck without emit
```

## Key Patterns

### Backend
- **Service = Go package with at least one `//encare:api` declaration.**
- **Endpoint annotations:** `//encore:api public` | `private` | `auth` (requires JWT)
- **Signatures:** `func Foo(ctx context.Context, p *Req) (*Resp, error)`
- **Auth:** JWT from `access_token` cookie in `authentication` service. Access token: 10min, refresh: 14-30d with rotation.
- **Sensitive fields:** `encore:"sensitive"` tag auto-redacts in tracing (`localhost:9400`)
- **Migrations:** `service/migrations/NN_description.up.sql` — one file per migration, only `.up.sql` (no `.down.sql`)
- **Cross-service DB access:** `sqldb.Named("servicename")`
- **Test DBs:** `et.NewTestDatabase()` for isolated test environments
- **Mock services in tests:** `et.MockService("name", mockObj)`, `et.MockEndpoint(handler, mockFn)`

### Frontend
- **API client:** Always import from `@/generated/client` (regenerate with `bun run gen` after backend changes). Use `createServerApi()` -> `new Client(Local, { ... })`.
- **Data fetching:** React Query (`@tanstack/react-query`). Query keys: `["entity", id, ...]`. No retry on `bun run gen`.
- **Auth flow:** `auth-guard.tsx` wraps protected routes. `AuthProvider` handles token refresh. Token expiry is auth-layer, NOT per-hook.
- **Forms:** React Hook Form + Zod. Errors via `FieldError`.
- **Route constants:** Route paths defined in `constants/routes.ts`, used in route definitions.
- **Alias:** `@/` → `client/src/` (both tsconfig and vite config).

## Secrets & Configuration

### Files
- **`.secrets.local.cue.example`** — template (safe to commit)
- **`.secrets.local.cue`** — your local secrets (GITIGNORED ✕)
- **`encore.app`** — Encore app ID only (`clockee-3m52`)

### Required fields (from `.secrets.local.cue.example`)
Copy the example to `.secrets.local.cue` then fill:
```bash
cp .secrets.local.cue.example .secrets.local.cue
```

| Field | Purpose |
|-------|---------|
| `SecretKey` | JWT signing |
| `Issuer` / `Audience` | JWT claims |
| `CookieEncryptionKey` | Session cookie encryption (AES-256-GCM via `shared/crypto.go`) |
| `AIModel` / `AIAPIKey` | Gemini LLM integration |
| `StripeSecretKey` / `StripeWebhookSecret` | Stripe payments |
| `GoogleClientID` / `Secret` / `RedirectURL` | Google OAuth |
| `DiscordClientID` / `Secret` / `RedirectURL` | Discord OAuth |
| `SigningPrivPEM` / `SigningKid` | JWT asymmetric signing (EC) |
| `EncryptionPubPEM` / `DecryptionPrivPEM` | Asymmetric crypto (used in `shared/crypto.go`) |

> **Note:** The example template omits `CookieHashKey`, `CookieBlockKey`, and `TokenEncryptionKey` which also exist in the filled `.secrets.local.cue`. Use your filled file as the true reference.

### Production secrets
```bash
encore secret set --prod SecretKey
# ... all other secrets
```

## Code-Generated Files (DO NOT EDIT)

| File | Source | Regenerate With |
|------|--------|-----------------|
| `client/src/generated/client.ts` | Encore backend API | `bun run gen` |
| `.encore/` | Encore daemon cache | automatic (gitignored) |
| `encore.gen.go`, `encore.gen.cue` | Encore internal | automatic (gitignored) |

## Testing

| Layer | Coverage |
|-------|----------|
| **Backend** | 17 test files — one per service (`*_test.go`). Run: `encore test ./...` |
| **Frontend** | None configured. Manual testing via dev server. |

## Gotchas

### Backend
- **Secrets file is local-only.** `.secrets.local.cue` is gitignored. You need the example template + your filled copy.
- **Encore daemon** must reinitialize after backend code changes. If APIs don't update: `encore daemon` (or restart `encore run`).
- **Migrations** have no `.down.sql` files. Encore auto-applies `.up.sql` on deploy only.
- **Service isolation** — each service has its own PostgreSQL DB. Cross-service queries use `sqldb.Named("servicename")`.
- **CSRF middleware** is implemented via double-submit cookie pattern (`server/shared/csrf.go`).

### Frontend
- **Always regenerate** `client/src/generated/client.ts` after backend endpoint changes. Import from `@/generated/client`.
- **Route protection** uses `authGuard.protect([...routes])` pattern — don't add guards per-route.
- **Build command** runs `tsc -b` first (project references). TypeScript errors stop the build.
- **No `vitest`** — frontend has no automated test framework.

### OAuth/PKCE
- PKCE challenges stored in the database, NOT passed to the client.
- OAuth token encryption uses AES-256-GCM in `server/shared/crypto.go`.
- Callback URLs must match OAuth provider config exactly.

### Other
- **`.rules`** — Contains LLM persona instructions (Corey). Do not modify.
- **Onboarding gate** — Users with incomplete onboarding redirect to `/onboarding` when switching orgs.
- **Vite uses `vite-plus` plugin** — dev script is `vp dev`, not `vite dev`. Build is `vp build`.
