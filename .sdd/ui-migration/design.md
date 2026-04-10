# Design: UI Migration - Technical Architecture

## Technical Approach

Migrate UI from `/old/src` to `/client/src` using **Clean Architecture** with a Netflix-inspired component hierarchy. The design separates presentation (components) from feature composition (containers) and routing (pages), with placeholder hooks/services for future backend integration.

**Key Principles:**
1. **Atomic Design:** atoms → molecules → organisms → templates → pages
2. **Smart/Dumb Pattern:** Containers manage state, components render props
3. **Placeholder Architecture:** Mock hooks/services return typed stub data
4. **Route Groups:** File-system routing with `(protected)`, `(auth)`, `(public)` segments
5. **Zero Logic in UI:** All API calls extracted to service layer

---

## Architecture Decisions

### Decision: Component Hierarchy

| Option | Tradeoff | Decision |
|--------|----------|----------|
| Flat component structure | Simple but unmaintainable at scale | ❌ Rejected |
| Atomic design (atoms→pages) | More files, better reusability | ✅ **Selected** |
| Feature-based folders | Good for features, poor cross-feature reuse | ❌ Rejected |

**Rationale:** Atomic design provides clear reusability boundaries. UI components in `/components/ui/` are app-agnostic; business components in `/components/business/` contain domain-specific UI without state logic.

---

### Decision: State Management Strategy

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Global State | Nanostores + `@nanostores/persistent` | Auth, org, theme |
| Server State | TanStack Query (React Query) | API data, caching |
| Local State | `useState`/`useReducer` | Component-internal UI state |
| Form State | React Hook Form + Zod | Form validation |

**Rationale:** Nanostores is lighter than Zustand (already in dependencies), reactive, and works without React. TanStack Query handles server state caching automatically.

---

### Decision: Placeholder Pattern

**Hooks** return consistent mock structure:
```typescript
{ data, isLoading, error, ...actions }
```

**Services** export pure functions with typed signatures:
```typescript
export async function getAgents(): Promise<Agent[]>
```

**Rationale:** Consistent patterns make swapping placeholders for real implementations trivial. TypeScript ensures type safety during migration.

---

## Final Folder Structure

```
client/src/
├── main.tsx                    # Entry point with BrowserRouter
├── app.tsx                     # Root component with Providers
├── index.css                   # Global styles, Tailwind directives
│
├── components/
│   ├── ui/                     # ✅ Atomic UI components (shadcn) - 50+ files
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── dialog.tsx
│   │   └── ... (input, table, badge, etc.)
│   │
│   └── business/               # 📦 Domain-specific UI components (migrated)
│       ├── app-header.tsx      # Top navigation bar
│       ├── app-sidebar.tsx     # Sidebar navigation
│       ├── app-logo.tsx        # Logo component
│       ├── app-dropdown.tsx    # Reusable dropdown wrapper
│       ├── org-switcher.tsx    # Organization selector
│       ├── chat.tsx            # Chat message list UI
│       ├── custom-pagination.tsx
│       ├── mode-toggle.tsx     # Theme switcher
│       ├── steps.tsx           # Multi-step indicator
│       └── ... (12-15 files)
│
├── containers/                 # 📦 Feature components (compose business components)
│   ├── home/
│   │   ├── hero.tsx
│   │   ├── features.tsx
│   │   ├── pricing.tsx
│   │   └── ... (7 files)
│   ├── conversations/
│   │   └── chat-container.tsx  # Composes <Chat /> + data logic
│   ├── agents/
│   │   └── agent-dropdown-container.tsx
│   └── ... (16 containers total)
│
├── pages/                      # Route components (compose containers)
│   ├── (public)/
│   │   ├── home.tsx
│   │   └── pricing.tsx
│   ├── (auth)/
│   │   ├── sign-in.tsx
│   │   ├── sign-up.tsx
│   │   └── ... (5 files)
│   ├── (protected)/
│   │   ├── (dashboard)/
│   │   │   ├── dashboard.tsx
│   │   │   ├── calendar.tsx
│   │   │   └── ... (13 files)
│   │   ├── (settings)/
│   │   │   ├── settings.tsx
│   │   │   └── ... (8 files)
│   │   └── ... (route groups)
│   └── (not-found)/
│       └── not-found.tsx
│
├── layouts/                    # Layout wrappers with nested outlets
│   ├── dashboard-layout.tsx    # Sidebar + header + <Outlet />
│   ├── settings-layout.tsx     # Tab navigation + <Outlet />
│   ├── account-layout.tsx
│   ├── onboarding-layout.tsx
│   └── auth-layout.tsx
│
├── forms/                      # Form components (React Hook Form + Zod)
│   ├── auth/
│   │   ├── credentials-form.tsx
│   │   ├── sign-up-form.tsx
│   │   └── ... (7 files)
│   ├── onboarding/
│   │   ├── availability-form.tsx
│   │   └── ... (3 files)
│   └── settings/
│       └── invite-member-form.tsx
│
├── hooks/                      # Custom hooks (placeholders → real)
│   ├── use-auth.ts             # Mock: returns { user: mockUser, signIn: fn }
│   ├── use-agents.ts           # Mock: returns { data: [], isLoading: false }
│   ├── use-organizations.ts
│   ├── use-onboarding.ts
│   └── ... (17 hooks total)
│
├── services/                   # API service layer (UI-only stubs)
│   ├── auth.service.ts
│   ├── agents.service.ts
│   ├── organizations.service.ts
│   └── ... (10 services)
│
├── stores/                     # Nanostores global state
│   ├── auth.store.ts
│   ├── organization.store.ts
│   ├── onboarding.store.ts
│   ├── sidebar.store.ts
│   ├── pricing.store.ts
│   └── subscription.store.ts
│
├── contexts/                   # React contexts (UI state, feature gates)
│   ├── current-org-context.tsx
│   ├── subscription-context.tsx
│   └── feature-gate-context.tsx
│
├── providers/                  # App providers composition
│   └── index.tsx               # QueryClient, ThemeProvider, Toaster
│
├── guards/                     # Route guards (UI-only stubs)
│   ├── auth-guard.tsx
│   └── feature-guard.tsx
│
├── lib/
│   ├── utils.ts                # cn() helper, common utilities
│   └── api-client.ts           # Encore API client (placeholder)
│
├── constants/
│   ├── routes.ts               # Route constants (PUBLIC_ROUTES, PRIVATE_ROUTES)
│   └── config.ts
│
├── types/
│   └── index.ts                # Global type definitions
│
└── __tests__/                  # Test files (future)
```

---

## Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                         PAGES (Routes)                           │
│  Compose Layouts + Containers, handle route params              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     LAYOUTS                                      │
│  Provide shared structure (sidebar, header, tabs)               │
│  Example: DashboardLayout = Sidebar + Header + <Outlet />       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     CONTAINERS                                   │
│  Feature-level composition, data composition from hooks         │
│  Example: ChatContainer = useConversations() + <Chat />         │
└─────────────────────────────────────────────────────────────────┘
              │                           │
              │ hooks                     │ business components
              ▼                           ▼
┌───────────────────────┐     ┌───────────────────────────────────┐
│       HOOKS           │     │        BUSINESS COMPONENTS        │
│  useAgents()          │     │  <AgentDropdown items={...} />    │
│  useOrganizations()   │     │  <Chat messages={...} />          │
│  → {data, loading}    │     │  → Pure UI, no data fetching      │
└───────────────────────┘     └───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       SERVICES (Placeholder)                     │
│  getAgents(): Promise<Agent[]>                                  │
│  → Mock data for UI testing                                     │
└─────────────────────────────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        STORES (Nanostores)                       │
│  $auth, $organization, $sidebar                                 │
│  → Global state, persisted to localStorage                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## Component Patterns

### Pattern 1: Atomic UI Component (`/components/ui/`)

```typescript
// components/ui/button.tsx
import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    return (
      <button
        className={cn(
          'base-styles',
          variants({ variant, size }),
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
```

**Characteristics:**
- Domain-agnostic (no business logic)
- Fully controlled via props
- ForwardRef for a11y
- Uses `cn()` for class merging

---

### Pattern 2: Business Component (`/components/business/`)

```typescript
// components/business/app-header.tsx
import { Button } from '@/components/ui/button';
import { AppLogo } from './app-logo';
import { AppDropdown } from './app-dropdown';
import { ModeToggle } from './mode-toggle';
import { Building, User } from 'lucide-react';

export interface AppHeaderProps {
  /** Show notifications icon */
  notifications?: boolean;
  /** Show credits display */
  credits?: boolean;
  /** Organization switcher component */
  children?: React.ReactNode;
  onMenuClick?: () => void;
}

export const AppHeader = ({
  notifications = false,
  credits = false,
  children,
  onMenuClick,
}: AppHeaderProps) => {
  return (
    <header className="fixed top-0 left-0 right-0 h-16 border-b bg-background">
      <div className="flex h-full items-center justify-between px-4">
        {/* Left: Logo + Org Switcher */}
        <div className="flex items-center gap-4">
          <AppLogo className="h-8 w-8" />
          {children}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <ModeToggle />
          <AppDropdown>
            <Button variant="ghost" size="icon">
              <User className="h-5 w-5" />
            </Button>
          </AppDropdown>
        </div>
      </div>
    </header>
  );
};
```

**Characteristics:**
- Domain-specific UI (app shell, navigation)
- Composes atomic components
- No internal state management (controlled via props)
- Clear prop interfaces with JSDoc

---

### Pattern 3: Container Component (`/containers/`)

```typescript
// containers/conversations/chat-container.tsx
import { Chat } from '@/components/business/chat';
import { Skeleton } from '@/components/ui/skeleton';
import { useConversations } from '@/hooks/use-conversations';
import { useCurrentOrg } from '@/contexts/current-org-context';

export const ChatContainer = () => {
  const { orgId } = useCurrentOrg();
  const { data: conversations, isLoading, error } = useConversations(orgId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (error) {
    return <EmptyState title="Failed to load conversations" />;
  }

  return <Chat conversations={conversations} />;
};
```

**Characteristics:**
- Subscribes to hooks/stores
- Handles loading/error states
- Composes business components with data
- May contain navigation logic (useNavigate)

---

### Pattern 4: Page Component (`/pages/`)

```typescript
// pages/(protected)/(dashboard)/conversations.tsx
import { ChatContainer } from '@/containers/conversations/chat-container';
import { DashboardLayout } from '@/layouts/dashboard-layout';

const ConversationsPage = () => {
  return (
    <DashboardLayout>
      <div className="container mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">Conversations</h1>
        <ChatContainer />
      </div>
    </DashboardLayout>
  );
};

export default ConversationsPage;
```

**Characteristics:**
- Maps to route
- Wraps with appropriate layout
- May handle route params (useParams)
- Minimal logic, mostly composition

---

## Placeholder Patterns

### Placeholder Hook Pattern

```typescript
// hooks/use-agents.ts
import { useQuery } from '@tanstack/react-query';
import { getAgents as getAgentsService } from '@/services/agents.service';
import type { Agent } from '@/types';

/**
 * Fetch agents for current organization
 * 
 * @param orgId - Organization ID (required)
 * @returns Query result with agents list
 * 
 * @todo Implement real API call in agents.service.ts
 */
export const useAgents = (orgId: string) => {
  return useQuery({
    queryKey: ['agents', orgId],
    queryFn: () => getAgentsService(orgId),
    enabled: !!orgId,
    // TODO: Remove staleTime when implementing real API
    staleTime: Infinity,
    // TODO: Replace with actual initial data from API
    initialData: () => getMockAgents(),
  });
};

// Mock data function for UI testing
function getMockAgents(): Agent[] {
  return [
    {
      id: 'agent-1',
      name: 'Support Agent',
      status: 'active',
      type: 'custom',
      createdAt: new Date().toISOString(),
    },
    // TODO: Add more mock agents as needed
  ];
}
```

**Pattern Notes:**
- Hook signature matches future implementation
- Uses `initialData` for instant UI rendering
- Comments mark TODO for backend integration
- Type-safe mock data structure

---

### Placeholder Service Pattern

```typescript
// services/agents.service.ts
import type { Agent, CreateAgentInput, UpdateAgentInput } from '@/types';

/**
 * Get all agents for an organization
 * @todo Implement API call to /agents endpoint
 */
export async function getAgents(orgId: string): Promise<Agent[]> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.agents.GetAgents({ organization_id: orgId });
  return getMockAgents();
}

/**
 * Get single agent by ID
 * @todo Implement API call to /agents/:id endpoint
 */
export async function getAgentById(
  orgId: string,
  agentId: string
): Promise<Agent> {
  // TODO: Replace with actual API call
  return getMockAgents().find((a) => a.id === agentId)!;
}

/**
 * Create a new agent
 * @todo Implement API call to POST /agents endpoint
 */
export async function createAgent(
  orgId: string,
  input: CreateAgentInput
): Promise<Agent> {
  // TODO: Replace with actual API call
  const newAgent: Agent = {
    id: `agent-${Date.now()}`,
    ...input,
    createdAt: new Date().toISOString(),
  };
  return newAgent;
}

// Mock data helper
function getMockAgents(): Agent[] {
  return [
    {
      id: 'agent-1',
      name: 'Support Agent',
      status: 'active',
      type: 'custom',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'agent-2',
      name: 'Sales Agent',
      status: 'inactive',
      type: 'template',
      createdAt: new Date().toISOString(),
    },
  ];
}
```

---

### Placeholder Store Pattern

```typescript
// stores/auth.store.ts
import { persistentAtom } from '@nanostores/persistent';
import { computed } from 'nanostores';

export interface AuthState {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user?: {
    id: string;
    email: string;
    name: string;
  };
}

/**
 * Authentication state
 * Persisted to localStorage for session recovery
 */
export const $auth = persistentAtom<AuthState | null>('auth', null, {
  encode: JSON.stringify,
  decode: JSON.parse,
});

/**
 * Whether auth has been hydrated from localStorage
 */
export const $authHydrated = computed($auth, () => true);

/**
 * Computed: Is user authenticated?
 */
export const $isAuthenticated = computed(
  $auth,
  (auth) => Boolean(auth?.accessToken)
);

/**
 * Set authentication state
 * @todo Add token refresh logic
 */
export function setAuth(auth: AuthState) {
  $auth.set(auth);
}

/**
 * Clear authentication state (logout)
 * @todo Call backend logout endpoint
 */
export function clearAuth() {
  $auth.set(null);
}
```

---

### Mock Data Structure

```typescript
// constants/mock-data.ts
import type { Organization, User, Agent, Conversation } from '@/types';

export const MOCK_USER: User = {
  id: 'user-1',
  email: 'john.doe@example.com',
  name: 'John Doe',
  avatarUrl: null,
  emailVerified: true,
  createdAt: new Date().toISOString(),
};

export const MOCK_ORGANIZATIONS: Organization[] = [
  {
    id: 'org-1',
    name: 'Acme Inc',
    slug: 'acme-inc',
    role: 'owner',
    logoUrl: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'org-2',
    name: 'Startup Co',
    slug: 'startup-co',
    role: 'member',
    logoUrl: null,
    createdAt: new Date().toISOString(),
  },
];

export const MOCK_AGENTS: Agent[] = [
  {
    id: 'agent-1',
    name: 'Support Agent',
    status: 'active',
    type: 'custom',
    organizationId: 'org-1',
    createdAt: new Date().toISOString(),
  },
];
```

---

## Navigation/Routing Strategy

### Route Groups (File-System Routing)

```
pages/
├── (public)/              # No auth required
│   ├── home.tsx          # / → PUBLIC_ROUTES.HOME
│   └── pricing.tsx       # /pricing
│
├── (auth)/                # Auth pages
│   ├── sign-in.tsx       # /auth/sign-in
│   └── sign-up.tsx       # /auth/sign-up
│
├── (protected)/           # Auth required (guard)
│   ├── (dashboard)/
│   │   ├── dashboard.tsx    # /:org/dashboard
│   │   └── calendar.tsx     # /:org/dashboard/calendar
│   │
│   ├── (settings)/
│   │   ├── settings.tsx     # /:org/settings
│   │   └── members.tsx      # /:org/settings/members
│   │
│   └── (organizations)/
│       └── organizations.tsx  # /organizations
│
└── (not-found)/
    └── not-found.tsx       # 404 page
```

### Route Constants

```typescript
// constants/routes.ts
export const PUBLIC_ROUTES = {
  HOME: '/',
  PRICING: '/pricing',
  SIGN_IN: '/auth/sign-in',
  SIGN_UP: '/auth/sign-up',
  SIGN_IN_SOCIAL_CALLBACK: '/auth/:provider/callback',
} as const;

export const PRIVATE_ROUTES = {
  ORGANIZATIONS: '/organizations',
  DASHBOARD: '/:organization/dashboard',
  SETTINGS: '/:organization/settings',
  ACCOUNT: '/account',
  ONBOARDING: '/:organization/onboarding',
} as const;

export type PublicRoute = (typeof PUBLIC_ROUTES)[keyof typeof PUBLIC_ROUTES];
export type PrivateRoute = (typeof PRIVATE_ROUTES)[keyof typeof PRIVATE_ROUTES];
```

### Auth Guard Pattern

```typescript
// guards/auth-guard.tsx
import { Navigate } from 'react-router';
import { useStore } from '@nanostores/react';
import { $isAuthenticated, $authHydrated } from '@/stores/auth.store';
import { PUBLIC_ROUTES } from '@/constants/routes';

interface AuthGuardProps {
  children: React.ReactNode;
}

export const AuthGuard = ({ children }: AuthGuardProps) => {
  const isAuthenticated = useStore($isAuthenticated);
  const isHydrated = useStore($authHydrated);

  // Wait for hydration
  if (!isHydrated) {
    return <LoadingSpinner />;
  }

  // Redirect to sign-in if not authenticated
  if (!isAuthenticated) {
    return <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace />;
  }

  return <>{children}</>;
};
```

---

## Container Composition Examples

### Example: Dashboard Page with Multiple Containers

```typescript
// pages/(protected)/(dashboard)/dashboard.tsx
import { DashboardLayout } from '@/layouts/dashboard-layout';
import { StatsContainer } from '@/containers/dashboard/stats-container';
import { RecentActivityContainer } from '@/containers/dashboard/recent-activity-container';
import { QuickActionsContainer } from '@/containers/dashboard/quick-actions-container';

const DashboardPage = () => {
  return (
    <DashboardLayout>
      <div className="container mx-auto p-6 space-y-6">
        <header className="mb-8">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back! Here's what's happening.
          </p>
        </header>

        <StatsContainer />
        <div className="grid gap-6 md:grid-cols-2">
          <RecentActivityContainer />
          <QuickActionsContainer />
        </div>
      </div>
    </DashboardLayout>
  );
};

export default DashboardPage;
```

### Example: Container with Data Composition

```typescript
// containers/dashboard/stats-container.tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useDashboardStats } from '@/hooks/use-dashboard-stats';
import { useCurrentOrg } from '@/contexts/current-org-context';

export const StatsContainer = () => {
  const { orgId } = useCurrentOrg();
  const { data: stats, isLoading } = useDashboardStats(orgId);

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className "h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatCard
        title="Total Conversations"
        value={stats.totalConversations}
        trend={stats.conversationTrend}
      />
      <StatCard
        title="Active Agents"
        value={stats.activeAgents}
        trend={stats.agentTrend}
      />
      <StatCard
        title="Response Time"
        value={stats.avgResponseTime}
        trend={stats.responseTrend}
      />
    </div>
  );
};
```

---

## Import Strategy

### Absolute Path Aliases

```json
// tsconfig.json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@/components/*": ["./src/components/*"],
      "@/containers/*": ["./src/containers/*"],
      "@/pages/*": ["./src/pages/*"],
      "@/hooks/*": ["./src/hooks/*"],
      "@/services/*": ["./src/services/*"],
      "@/stores/*": ["./src/stores/*"]
    }
  }
}
```

### Barrel Exports (Use Sparingly)

```typescript
// components/business/index.ts
export { AppHeader } from './app-header';
export { AppSidebar } from './app-sidebar';
export { AppLogo } from './app-logo';
export { Chat } from './chat';
// Avoid wildcard exports for better tree-shaking
```

**Best Practices:**
1. ✅ Use `@/` for all internal imports
2. ✅ Avoid deep relative imports (`../../../`)
3. ⚠️ Use barrel exports only in index files, not at root
4. ❌ Don't use barrel exports in hot paths (can impact tree-shaking)

---

## Naming Conventions

| Category | Convention | Example |
|----------|-----------|---------|
| Components | PascalCase | `AppHeader.tsx`, `AgentDropdown.tsx` |
| Hooks | camelCase with `use` prefix | `useAgents.ts`, `useAuth.ts` |
| Services | camelCase with `.service.ts` suffix | `agents.service.ts` |
| Stores | camelCase with `.store.ts` suffix | `auth.store.ts` |
| Contexts | kebab-case with `-context.tsx` suffix | `current-org-context.tsx` |
| Layouts | kebab-case with `-layout.tsx` suffix | `dashboard-layout.tsx` |
| Forms | kebab-case with `-form.tsx` suffix | `sign-in-form.tsx` |
| Constants | UPPER_SNAKE_CASE | `PUBLIC_ROUTES`, `MOCK_USERS` |
| Types/Interfaces | PascalCase | `Agent`, `AuthState`, `DashboardProps` |
| Files | kebab-case | `app-header.tsx`, `use-dashboard-stats.ts` |

---

## Error Boundaries

```typescript
// components/error-boundary.tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
    // TODO: Send to error tracking service
  }

  public render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription>
              {this.state.error?.message || 'An unexpected error occurred.'}
            </AlertDescription>
          </Alert>
        )
      );
    }

    return this.props.children;
  }
}
```

**Usage at Feature Boundaries:**
```typescript
// pages/(protected)/(dashboard)/dashboard.tsx
import { ErrorBoundary } from '@/components/error-boundary';
import { StatsContainer } from '@/containers/dashboard/stats-container';

const DashboardPage = () => (
  <DashboardLayout>
    <ErrorBoundary fallback={<StatsSkeleton />}>
      <StatsContainer />
    </ErrorBoundary>
  </DashboardLayout>
);
```

---

## Loading States

### Skeleton Pattern

```typescript
// containers/dashboard/stats-skeleton.tsx
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export const StatsSkeleton = () => (
  <div className="grid gap-4 md:grid-cols-3">
    {[1, 2, 3].map((i) => (
      <Card key={i}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-4" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-3 w-32 mt-2" />
        </CardContent>
      </Card>
    ))}
  </div>
);
```

---

## Migration Batch Structure

| Phase | Folder | Files | Dependencies |
|-------|--------|-------|--------------|
| 1 | `/layouts/`, `/components/business/` | 17 | None |
| 2 | `/pages/(auth)/`, `/forms/auth/` | 13 | Phase 1 |
| 3 | `/pages/(protected)/(dashboard)/`, `/containers/` | 26 | Phase 1, 2 |
| 4 | `/pages/(protected)/(settings)/`, `/pages/(account)/` | 14 | Phase 1 |
| 5 | `/pages/(protected)/(onboarding)/`, `/forms/onboarding/` | 7 | Phase 1, 2 |
| 6 | `/pages/(protected)/(organizations)/`, `/forms/organizations/` | 6 | Phase 1, 2 |
| 7 | `/containers/`, `/components/business/` (remaining) | 20 | Phase 3 |
| 8 | `/hooks/`, `/services/`, `/stores/`, `/contexts/` | 22 | All phases |

---

## Open Questions

- [ ] Confirm route path format matches Encore routing (slug vs ID for orgs)
- [ ] Decide if forms folder should be nested in features or flat structure
- [ ] Determine error boundary strategy (global vs per-feature)
- [ ] Confirm if shadcn dark mode toggle should use `next-themes` or custom

---

## Summary

- **Approach:** Clean Architecture with atomic design (components → containers → pages)
- **Key Decisions:** 8 documented (hierarchy, state, placeholders, imports, etc.)
- **Files Affected:** ~206 total (146 migrated, 60 placeholders)
- **Testing Strategy:** UI renders with mock data, TypeScript compilation, visual validation
- **Open Questions:** 4 (routing, form structure, error boundaries, theme)

**Next Step:** Ready for sdd-tasks (implementation breakdown).
