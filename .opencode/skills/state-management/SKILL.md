---
name: state-management
description: Frontend state management strategy — nanostores (global), React Query (server), React Context (session/theme), when to use which.
summary: "Three-layer state: nanostores for auth/sidebar/onboarding/pricing, React Query for all server data, React Context for session/theme. Clear decision tree for choosing the right layer."
token_hint: full
compatibility: opencode
---

# State Management — Clockee Frontend

## Architecture

Clockee uses a **three-layer state strategy**:

| Layer | Technology | Purpose | Persistence |
|-------|-----------|---------|-------------|
| **Global client state** | nanostores | Auth, sidebar, onboarding, pricing | localStorage |
| **Server state** | @tanstack/react-query | All API data, mutations | In-memory (cache) |
| **UI state** | React Context | Session, theme | In-memory |

## Decision Tree

```
Is this data from the server API?
  YES → React Query (useQuery / useMutation)
  NO ↓
Does it need to persist across page reloads?
  YES → nanostores + localStorage
  NO ↓
Is it shared across many components?
  YES → React Context (session, theme)
  NO → useState (local component state)
```

## Layer 1: Nanostores (Global Client State)

### Store Structure

```
src/stores/
  (auth)/
    auth.ts          # $auth, $isAuthenticated, setAuth(), clearAuth()
  (onboarding)/
    onboarding.ts    # $onboardingStep, $onboardingData
  (pricing)/
    pricing.ts       # $selectedPlan, $billingCycle
  (sidebar)/
    sidebar.ts       # $sidebarOpen, $sidebarCollapsed
```

### Auth Store Pattern

```typescript
import { atom, computed } from "nanostores";

interface AuthState {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export const $auth = atom<AuthState | null>(null);
export const $isAuthenticated = computed($auth, (auth) => !!auth?.accessToken);

export function setAuth(state: AuthState) {
  $auth.set(state);
  localStorage.setItem("auth", JSON.stringify(state));
}

export function clearAuth() {
  $auth.set(null);
  localStorage.removeItem("auth");
}

// Hydrate from localStorage on app start
const stored = localStorage.getItem("auth");
if (stored) {
  try {
    $auth.set(JSON.parse(stored));
  } catch {
    clearAuth();
  }
}
```

### Using Nanostores in Components

```typescript
import { useStore } from "@nanostores/react";
import { $isAuthenticated } from "@/stores/(auth)/auth";

function MyComponent() {
  const isAuthenticated = useStore($isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" />;
  }

  return <div>Authenticated content</div>;
}
```

### Using Nanostores Outside React

```typescript
import { $auth } from "@/stores/(auth)/auth";

// In API client
const auth = $auth.get();
if (auth?.accessToken) {
  headers.set("Authorization", `Bearer ${auth.accessToken}`);
}
```

## Layer 2: React Query (Server State)

### Query Pattern

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

// Query
export function useGetServices(orgId: string) {
  return useQuery({
    queryKey: ["services", orgId],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.scheduling.GetServices({ organization_id: orgId, page: 1, limit: 20 });
    },
  });
}

// Mutation
export function useCreateService(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateServiceRequest) => {
      const api = await createServerApi("private");
      return api.scheduling.CreateService({ ...data, organization_id: orgId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services", orgId] });
    },
  });
}
```

### Query Key Conventions

```typescript
// Single resource
["service", id]
["user", userId]

// List resources
["services", orgId, page, search]
["members", orgId]

// Nested resources
["service", id, "staff"]
["appointment", id, "notes"]
```

### Stale Time Guidelines

| Resource | Stale Time | Reason |
|----------|-----------|--------|
| Plans/pricing | 5 minutes | Rarely changes |
| Services | 1 minute | Changes occasionally |
| Appointments | 30 seconds | Changes frequently |
| Notifications | 0 (always fresh) | Real-time via SSE |
| User profile | 5 minutes | Rarely changes |
| Organization settings | 1 minute | Changes occasionally |

## Layer 3: React Context (UI State)

### Session Context

```typescript
// contexts/session-context.tsx
interface SessionContextType {
  session: Session | null;
  isLoading: boolean;
  refreshSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType | null>(null);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
```

### Theme Context (next-themes)

```typescript
import { ThemeProvider } from "next-themes";

<ThemeProvider defaultTheme="dark" storageKey="clockee-theme">
  <App />
</ThemeProvider>
```

## When to Use Each Layer

### Use Nanostores When:
- ✅ Auth state (tokens, login status)
- ✅ Sidebar state (open/collapsed)
- ✅ Onboarding progress (step, form data)
- ✅ Pricing selection (plan, billing cycle)
- ✅ Any state that needs localStorage persistence
- ✅ State accessed outside React components

### Use React Query When:
- ✅ Any data from Encore API
- ✅ Lists with pagination
- ✅ Single resource fetches
- ✅ Mutations (create, update, delete)
- ✅ Infinite scroll data
- ✅ Optimistic updates

### Use React Context When:
- ✅ Session data (user + orgs)
- ✅ Theme (dark/light)
- ✅ Data needed by many components at different levels

### Use useState When:
- ✅ Form input values (before submission)
- ✅ Modal open/close state
- ✅ Local UI toggles
- ✅ Temporary computation state

## Rules

1. **Never put server state in nanostores** — use React Query
2. **Never put auth state in React Query** — use nanostores (needed outside React)
3. **Always invalidate queries after mutations** — `queryClient.invalidateQueries()`
4. **Hydrate nanostores from localStorage** on app start
5. **Use `useStore()` for nanostores in React** — not `$store.get()`
6. **Use `computed()` for derived nanostores** — not manual computation
7. **Query keys must be serializable** — no objects with methods
8. **Set appropriate stale times** — don't over-fetch, don't under-fetch
