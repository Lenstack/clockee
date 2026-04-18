# AGENTS.md - Clockee Development Guide

## Project Overview

**Stack:**
- **Backend:** Encore.go (Go 1.25.0), monorepo with services
- **Frontend:** React 19 + TypeScript + Vite + React Router
- **Database:** PostgreSQL (via Encore storage)
- **Package Manager:** bun@1.3.12

**Architecture:**
```
clockee/
├── server/           # Encore.go backend services
│   ├── authentication/    # Auth service (OAuth, JWT, sessions)
│   ├── organizations/     # Org management
│   ├── scheduling/        # Appointments
│   ├── customers/         # Customer management
│   ├── payments/          # Stripe integration
│   ├── messaging/         # Internal messaging
│   ├── notifications/     # Notifications
│   ├── shared/            # Shared code (crypto, cookies, JWT, OAuth)
│   └── Encore services...
├── client/           # React frontend
│   ├── src/
│   │   ├── hooks/         # React Query hooks
│   │   ├── forms/         # React Hook Form components
│   │   ├── pages/         # Route pages
│   │   └── generated/     # Generated API client (DO NOT EDIT)
│   └── package.json
└── encore.app        # Encore app ID: clockee-3m52
```

---

## Essential Commands

### Frontend (client/)
```bash
bun install              # Install dependencies
bun run dev              # Start dev server
bun run build            # Type-check + build
bun run gen              # Regenerate API client from backend
bun run lint             # ESLint check
```

### Backend (server/)
```bash
encore run               # Run Encore backend locally
encore test ./...        # Run tests
encore check             # Type-check backend
encore db proxy          # Start local DB proxy
encore db shell authentication  # Open psql shell
```

### Critical Order
```bash
# Before frontend dev, ensure backend is running
1. encore run                # Terminal 1
2. cd client && bun run gen  # Generate fresh API client
3. bun run dev               # Start frontend
```

---

## Key Development Patterns

### Frontend Hooks
- **React Query** for all data fetches
- **Query keys:** `["entity", id, params...]`
- **Auth:** `useMe()` hook returns current user, auto-refreshes on 401
- **API calls:** Always use generated client (`src/generated/client.ts`)

### Backend Services
- **Service definition:** Package name = service name
- **API endpoints:** `//encore:api public|private|auth`
- **Auth handler:** In authentication service, reads JWT from `access_token` cookie
- **Errors:** Use `errs.Error` with proper codes (errs.Unauthenticated, etc.)

### Database
- **Migrations:** `service/migrations/NN_description.up.sql`
- **Pattern:** Always use transactions for multi-step writes
- **Testing:** `et.NewTestDatabase()` for isolated test DBs

---

## Code Generated Files

### `client/src/generated/client.ts`
- **Regenerate:** `bun run gen` (runs after backend changes)
- **DO NOT EDIT:** Auto-generated from Encore backend
- **Usage:** Import and use in service files
```typescript
import { createServerApi } from "@/lib/api";
const api = await createServerApi();
await api.authentication.SignIn(request);
```

---

## Testing

### Backend
```bash
encore test ./authentication/...    # Test specific service
encore test ./... -v                # All tests verbose
```

### Frontend
- Currently no test suite configured
- Manual testing via dev server

---

## Secrets & Configuration

### Local Development
```bash
# Copy and edit .secrets.local.cue.example
cp .secrets.local.cue.example .secrets.local.cue
# Fill in required values

# Required secrets:
- SecretKey
- Issuer
- Audience
- CookieHashKey
- CookieBlockKey
- GoogleClientID/RedirectURL
- DiscordClientID/RedirectURL
- StripeSecretKey
- SigningPrivPEM
```

### Production Secrets
```bash
encore secret set --prod SecretKey
encore secret set --prod StripeSecretKey
# ... other secrets
```

---

## Important Constraints

### OAuth/PKCE Flow
- OAuth token encryption uses AES-256-GCM (`server/shared/crypto.go`)
- PKCE challenges stored in database, NOT in client
- Callback URLs must match exactly what's configured in OAuth providers

### Authentication
- Access token: 10min expiry, HttpOnly Secure cookie
- Refresh token: 14-30 days, stored in DB with rotation
- **CSRF:** Not yet implemented (needs middleware)
- **Onboarding:** Organizations redirect to `/onboarding` if incomplete

### Session Switching
- Switching orgs checks `onboarding_completed` flag
- Incomplete onboarding → redirect to `/onboarding`
- Uses React Query optimistic updates

---

## Architecture Notes

### Auth Flow (Complex - Know This)
```
Frontend
├─ AuthProvider (owns refresh logic)
├─ API wrapper (simple HTTP calls, no auth logic)
└─ React Query (dumb caching, retry: false)

Backend
├─ AuthHandler (validates JWT from cookie)
├─ PKCE flow (generate → store → validate)
└─ Token rotation (single-use refresh tokens)
```

### Services
- **authentication:** OAuth, JWT, sessions, magic links, 2FA
- **organizations:** CRUD, onboarding, member management
- **scheduling:** Appointments, time slots
- **shared:** Common utilities (crypto, cookies, JWT, OAuth client)

### Database Per Service
- Each service gets its own PostgreSQL database
- Cross-service DB access via `sqldb.Named("servicename")`
- Migrations auto-applied on deploy

---

## Common Gotchas

### Frontend
- **Token expiry:** Handled by AuthProvider, not individual hooks
- **Route guards:** `auth-guard.tsx` protects private routes
- **Error boundaries:** Global ErrorBoundary in providers-wrapper
- **Generated client:** Must regenerate after backend changes

### Backend
- **Secrets:** Local overrides in `.secrets.local.cue`
- **Encore daemon:** Restart if APIs don't update: `encore daemon`
- **Migrations:** Must be named `NN_description.up.sql`
- **Service isolation:** Mock with `et.MockService()` in tests

### Database
- **Connection:** Use `encore db proxy` for local dev
- **Shell:** `encore db shell auth` for direct access
- **Reset:** `encore db reset authentication` to clear

---

## UI Conventions

### Forms
- React Hook Form + Zod validation
- Pattern: `<Form />` wrapper with submit handler
- Error display: `FieldError` component

### Pages
- Protected: Require auth guard
- Loading: Centered spinner with message
- Empty states: Icon + title + description + CTA

### Components
- **Card** for list items
- **Badge** for status indicators
- **Sheet** for slide-over panels
- **DropdownMenu** for actions

---

## File Ownership

### Backend
- `server/authentication/` → @corey
- `server/organizations/` → @corey
- `server/scheduling/` → @corey
- `server/shared/` → Global utilities

### Frontend
- `client/src/hooks/` → Data fetching
- `client/src/forms/` → Form components
- `client/src/pages/` → Route pages
- `client/src/components/` → Reusable UI

---

## Testing Quirks

### Backend
- Encore provides automatic tracing at `localhost:9400`
- Mock endpoints: `et.MockEndpoint(hello.Ping, mockFn)`
- Mock services: `et.MockService("serviceName", mockObj)`

### Frontend
- No automated tests yet
- Manual testing flow:
  1. `encore run`
  2. `bun run gen`
  3. `bun run dev`
  4. Test in browser

---

## CI/CD

### Deploy
```bash
# Local dev
encore run

# Preview environments
git push feature-branch

# Production
git push main
```

### Encore Flow
- Automatic preview environments per branch
- Tracing, logs, metrics built-in
- No manual infrastructure management

---

## References

- **Encore Docs:** https://encore.dev/docs/go
- **Main Config:** `.rules` (comprehensive Encore guide)
- **Secrets Example:** `.secrets.local.cue.example`
- **CLI Reference:** `encore help` or https://encore.dev/docs/go/cli
