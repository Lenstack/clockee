---
name: frontend-guards
description: Frontend route guards — two-layer auth + org validation, redirect chains, session management, organization lifecycle flow.
summary: "ProtectedRouteGuard (auth check) → OrganizationGuard (org exists → onboarding → subscription), session context, nanostores auth state."
token_hint: full
compatibility: opencode
---

# Frontend Guards — Clockee Route Protection

## Architecture

Clockee uses a **two-layer guard system** for all protected routes:

```
<Route element={<ProtectedRouteGuard />}>          ← Layer 1: Auth check
  <Route element={<DashboardLayout />}>
    <Route element={<OrganizationGuard />}>         ← Layer 2: Org validation
      <Route path="dashboard" element={<DashboardPage />} />
      <Route path="settings" element={<SettingsPage />} />
    </Route>
  </Route>
</Route>
```

## Layer 1: ProtectedRouteGuard

**File**: `helpers/guards/protected.tsx` (14 lines)

```typescript
import { PUBLIC_ROUTES } from "@/constants/routes";
import { $isAuthenticated } from "@/stores/(auth)/auth";
import { useStore } from "@nanostores/react";
import { Navigate, Outlet } from "react-router";

export const ProtectedRouteGuard = () => {
  const isAuthenticated = useStore($isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace />;
  }

  return <Outlet />;
};
```

### How It Works

1. Reads `$isAuthenticated` from nanostores auth store
2. If not authenticated → redirect to `/sign-in`
3. If authenticated → renders child routes via `<Outlet />`

### Auth Store (`stores/(auth)/auth`)

```typescript
import { atom } from "nanostores";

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
```

## Layer 2: OrganizationGuard

**File**: `helpers/guards/organization.tsx` (29 lines)

```typescript
import { useSession } from "@/contexts/session-context";
import { Navigate, Outlet, useLocation, useParams } from "react-router";

export const OrganizationGuard = () => {
  const { session, isLoading } = useSession();
  const { org: orgSlug } = useParams();
  const location = useLocation();

  if (isLoading) return null;

  const currentOrg = session?.organizations?.find((o) => o.slug === orgSlug);

  const isOnboardingComplete = currentOrg?.onboarding_completed;
  const isSubscribed = !!currentOrg?.subscription;

  if (!currentOrg) return <Navigate to="/orgs" replace />;
  if (!isOnboardingComplete && !location.pathname.includes("/onboarding")) {
    return <Navigate to={`/${orgSlug}/onboarding`} replace />;
  }
  if (isOnboardingComplete && !isSubscribed && !location.pathname.includes("/subscribe")) {
    return <Navigate to={`/${orgSlug}/subscribe`} replace />;
  }

  return <Outlet />;
};
```

### Redirect Chain

```
User accesses /:org/dashboard
  ↓
ProtectedRouteGuard: Is user authenticated?
  NO → /sign-in
  YES ↓
OrganizationGuard: Does user belong to this org?
  NO → /orgs (org selection page)
  YES ↓
OrganizationGuard: Is onboarding complete?
  NO → /:org/onboarding (unless already on onboarding page)
  YES ↓
OrganizationGuard: Is subscription active?
  NO → /:org/subscribe (unless already on subscribe page)
  YES ↓
Render <DashboardPage />
```

### Guard Exceptions

The guard allows access to specific paths even when conditions aren't met:

| Condition | Allowed Path | Purpose |
|-----------|-------------|---------|
| Onboarding incomplete | `/:org/onboarding` | Let user complete onboarding |
| Not subscribed | `/:org/subscribe` | Let user subscribe |

## Session Context

**File**: `contexts/session-context.tsx`

```typescript
// Provides session data to all components
const { session, isLoading, refreshSession } = useSession();

// Session includes:
interface Session {
  user: { id: string; name: string; email: string };
  organizations: Array<{
    id: string;
    slug: string;
    name: string;
    role: string;
    onboarding_completed: boolean;
    subscription?: { plan: string; status: string };
  }>;
}
```

## Route Structure

```typescript
// App.tsx
<Routes>
  {/* Public routes */}
  <Route path="/sign-in" element={<SignInPage />} />
  <Route path="/sign-up" element={<SignUpPage />} />

  {/* Protected routes */}
  <Route element={<ProtectedRouteGuard />}>
    {/* Org selection */}
    <Route path="/orgs" element={<OrgsPage />} />

    {/* Org-scoped routes */}
    <Route path="/:org" element={<DashboardLayout />}>
      <Route element={<OrganizationGuard />}>
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="settings" element={<SettingsLayout />}>
          <Route path="general" element={<GeneralSettingsPage />} />
          <Route path="team" element={<TeamSettingsPage />} />
          <Route path="billing" element={<BillingSettingsPage />} />
        </Route>
      </Route>

      {/* Onboarding — accessible without completing onboarding */}
      <Route path="onboarding" element={<OnboardingPage />} />

      {/* Subscribe — accessible without subscription */}
      <Route path="subscribe" element={<SubscribePage />} />
    </Route>
  </Route>
</Routes>
```

## Adding New Protected Routes

### Step 1: Place under ProtectedRouteGuard

```typescript
<Route element={<ProtectedRouteGuard />}>
  {/* New route goes here */}
</Route>
```

### Step 2: Place under OrganizationGuard if org-scoped

```typescript
<Route path="/:org" element={<DashboardLayout />}>
  <Route element={<OrganizationGuard />}>
    <Route path="new-feature" element={<NewFeaturePage />} />
  </Route>
</Route>
```

### Step 3: Add to dashboard nav

```typescript
// layouts/dashboard-layout.tsx
const navItems = [
  { label: "Dashboard", path: `/${org}/dashboard`, icon: LayoutDashboard },
  { label: "New Feature", path: `/${org}/new-feature`, icon: Sparkles },
  // ...
];
```

## Common Patterns

### Accessing Current Org

```typescript
const { session } = useSession();
const { org: orgSlug } = useParams();
const currentOrg = session?.organizations?.find((o) => o.slug === orgSlug);
```

### Checking Permissions

```typescript
const hasPermission = (requiredRole: string) => {
  const roleOrder = ["owner", "admin", "manager", "member", "viewer"];
  return roleOrder.indexOf(currentOrg?.role ?? "viewer") <= roleOrder.indexOf(requiredRole);
};
```

### Redirecting Programmatically

```typescript
import { useNavigate } from "react-router";

const navigate = useNavigate();
navigate(`/${orgSlug}/settings/billing`);
```

## Rules

1. **Always use guards** — never expose protected routes directly
2. **Guard exceptions** — onboarding and subscribe pages bypass their respective checks
3. **Loading state** — OrganizationGuard returns `null` while loading (prevents flash)
4. **Use `replace`** — all guard redirects use `replace` to prevent back-button loops
5. **Session refresh** — call `refreshSession()` after org changes (create, update, subscribe)
6. **Auth store persistence** — auth state persists in localStorage, cleared on sign-out
7. **Org slug from URL** — `useParams()` extracts `:org` from URL path
