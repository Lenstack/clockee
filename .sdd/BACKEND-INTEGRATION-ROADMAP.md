# Backend Integration Roadmap

**Using Encore-Generated TypeScript Client**

**Date:** April 10, 2026  
**Status:** Ready to Begin  
**Generated Client:** `client/src/generated/client.ts` (156KB)

---

## Backend Integration Strategy

### Approach
Replace mock implementations with real API calls using the **Encore-generated TypeScript client**.

### Generated Client Services

The Encore client provides strongly-typed API clients for all backend services:

```typescript
import Client, { Local } from '@/generated/client';

const client = new Client(Local);

// Available services:
client.authentication  // 39 methods
client.agents         // 4 methods
client.organizations  // 12 methods
client.scheduling     // (methods TBD)
client.notifications  // (methods TBD)
client.payments       // (methods TBD)
client.messaging      // (methods TBD)
client.integrations   // (methods TBD)
client.subscriptions  // (methods TBD)
client.usage          // (methods TBD)
```

---

## Integration Priority

### Phase 1: Authentication (CRITICAL) ⭐⭐⭐
**Goal:** Enable real authentication flows

**Services:**
- `authentication.ServiceClient`

**Key Methods:**
```typescript
// Auth flows
SignIn(credentials)           // POST /auth/sign-in
SignUp(params)                // POST /auth/sign-up
SignOut()                     // DELETE /auth/sessions/{id}
SignInMagicLink(params)       // POST /auth/magic-link
SignInSocial(provider)        // GET /auth/oauth/{provider}

// Password management
ForgetPassword(email)         // POST /auth/forget-password
ResetPassword(params)         // POST /auth/reset-password
ChangePassword(params)        // POST /auth/change-password

// 2FA
EnableTwoFactor(params)       // POST /auth/two-factor/enable
VerifyTwoFactor(code)         // POST /auth/two-factor/verify
DisableTwoFactor()            // POST /auth/two-factor/disable
GenerateBackupCodes()         // POST /auth/two-factor/backup-codes

// User & context
Me()                          // GET /auth/me
GetSessions()                 // GET /auth/sessions
DeleteSession(id)             // DELETE /auth/sessions/{id}
RefreshToken()                // POST /auth/refresh-token

// Organizations
GetOrganizations()            // GET /auth/organizations
CreateOrganization(params)    // POST /auth/organizations
GetOrganization(id)           // GET /auth/organizations/{id}
UpdateOrganization(id, params)// POST /auth/organizations/{id}
DeleteOrganization(id)        // DELETE /auth/organizations/{id}
SwitchOrganization(id)        // POST /auth/organizations/{id}/switch

// Members & Invitations
GetMembers(orgId)             // GET /auth/organizations/{id}/members
CreateInvitation(orgId, params)// POST /auth/organizations/{id}/invitations
GetInvitations(orgId)         // GET /auth/organizations/{id}/invitations
AcceptInvitation(orgId, id)   // POST /auth/organizations/{id}/invitations/{id}/accept
RejectInvitation(orgId, id)   // POST /auth/organizations/{id}/invitations/{id}/reject
CancelInvitation(orgId, id)   // POST /auth/organizations/{id}/invitations/{id}/cancel
DeleteMember(orgId, id)       // DELETE /auth/organizations/{id}/members/{id}
UpdateMemberRole(orgId, id, role) // POST /auth/organizations/{id}/members/{id}/role
```

**Implementation Tasks:**
1. ✅ Generate TypeScript client from Encore (DONE)
2. ⏳ Update `auth.service.ts` to use generated client
3. ⏳ Update `use-auth.ts` hook to call real API
4. ⏳ Update `auth.store.ts` to use real auth state
5. ⏳ Implement token management (JWT/refresh)
6. ⏳ Implement OAuth flows (Google, Microsoft, etc.)
7. ⏳ Implement 2FA flows

**Files to Update:**
- `client/src/services/auth.service.ts`
- `client/src/hooks/use-auth.ts`
- `client/src/stores/auth.store.ts`
- `client/src/generated/client.ts` (already exists)

**Estimated:** 4-6 hours

---

### Phase 2: Organizations (CRITICAL) ⭐⭐⭐
**Goal:** Enable multi-tenant organization management

**Services:**
- `authentication.ServiceClient` (org methods)
- `organizations.ServiceClient` (if exists)

**Key Methods:**
```typescript
// Already in auth service:
GetOrganizations()
CreateOrganization(params)
GetOrganization(id)
UpdateOrganization(id, params)
DeleteOrganization(id)
SwitchOrganization(id)

// Organization-specific (if separate service):
GetMembers()
InviteMember()
RemoveMember()
UpdateMemberRole()
```

**Implementation Tasks:**
1. ⏳ Update `organizations.service.ts`
2. ⏳ Update `use-organizations.ts` hook
3. ⏳ Update `organizations.store.ts`
4. ⏳ Implement org switcher logic
5. ⏳ Test org isolation

**Files to Update:**
- `client/src/services/organizations.service.ts`
- `client/src/hooks/use-organizations.ts`
- `client/src/stores/organizations.store.ts`

**Estimated:** 2-3 hours

---

### Phase 3: Dashboard Core (HIGH) ⭐⭐
**Goal:** Enable main dashboard features

#### 3a: Agents Service
**Services:** `agents.ServiceClient`

**Methods:**
```typescript
GetAgents()              // GET /agents
GetAgent(id)             // GET /agents/{id}
CreateAgent(params)      // POST /agents
// UpdateAgent? (check generated client)
// DeleteAgent? (check generated client)
UploadAgentKnowledgeBase(agentId, body) // POST /agents/{id}/upload-knowledge-base
```

**Files to Update:**
- `client/src/services/agents.service.ts`
- `client/src/hooks/use-agents.ts`

**Estimated:** 1-2 hours

#### 3b: Conversations Service
**Services:** `messaging.ServiceClient`

**Methods:** (check generated client for exact names)
```typescript
GetConversations()
GetConversation(id)
SendMessage(conversationId, message)
// ... more messaging methods
```

**Files to Update:**
- `client/src/services/conversations.service.ts`
- `client/src/hooks/use-conversations.ts`

**Estimated:** 2-3 hours

#### 3c: Scheduling Service
**Services:** `scheduling.ServiceClient`

**Methods:** (check generated client)
```typescript
GetScheduleSlots()
CreateAppointment()
// ... more scheduling methods
```

**Files to Update:**
- `client/src/services/scheduling.service.ts`
- `client/src/hooks/use-dashboard-stats.ts` (partial)

**Estimated:** 2-3 hours

**Phase 3 Total:** 5-8 hours

---

### Phase 4: Notifications (MEDIUM) ⭐⭐
**Goal:** Enable real-time notifications

**Services:** `notifications.ServiceClient`

**Methods:** (check generated client)
```typescript
GetNotifications()
MarkAsRead(id)
MarkAllAsRead()
// ... more notification methods
```

**Files to Update:**
- `client/src/services/notifications.service.ts`
- `client/src/hooks/use-notifications.tsx`

**Estimated:** 2-3 hours

---

### Phase 5: Subscriptions & Billing (MEDIUM) ⭐⭐
**Goal:** Enable subscription management and billing

**Services:**
- `subscriptions.ServiceClient`
- `usage.ServiceClient`
- `payments.ServiceClient` (Stripe integration)

**Methods:** (check generated clients)
```typescript
// Subscriptions
GetCurrentSubscription()
UpgradeSubscription(plan)
DowngradeSubscription(plan)
CancelSubscription()

// Usage
GetUsage()
GetUsageHistory()

// Payments
GetPaymentMethods()
AddPaymentMethod()
DeletePaymentMethod()
```

**Files to Update:**
- `client/src/stores/auth.store.ts` (add subscription state)
- `client/src/hooks/use-subscribe.tsx`
- `client/src/components/business/usage-meter.tsx` (real data)
- `client/src/components/business/billing-alert.tsx` (real alerts)

**Estimated:** 4-6 hours

---

### Phase 6: Additional Features (LOWER) ⭐
**Goal:** Complete remaining features

#### 6a: Customers
**Services:** `customers.ServiceClient`

#### 6b: Reviews
**Services:** `reviews.ServiceClient`

#### 6c: Integrations
**Services:** `integrations.ServiceClient`

**Estimated:** 6-8 hours total

---

## Integration Pattern

### Service Layer Pattern

```typescript
// client/src/services/auth.service.ts
import Client, { Local } from '@/generated/client';
import type { SignInRequest, SignInResponse } from '@/generated/client';

const encoreClient = new Client(Local);

export const authService = {
  async signIn(credentials: SignInCredentials): Promise<AuthResult> {
    const response = await encoreClient.authentication.SignIn({
      email: credentials.email,
      password: credentials.password,
    });
    
    // Transform Encore response to app format
    return {
      user: response.user,
      token: response.token,
      refreshToken: response.refreshToken,
      expiresAt: response.expiresAt,
    };
  },
  
  // ... more methods
};
```

### Hook Pattern

```typescript
// client/src/hooks/use-auth.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/services/auth.service';
import { authStore } from '@/stores/auth.store';

export function useSignIn() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: authService.signIn,
    onSuccess: (data) => {
      // Update TanStack Query cache
      queryClient.setQueryData(['auth', 'me'], data.user);
      
      // Update Nanostore
      authStore.setUser(data.user);
      authStore.setToken(data.token);
    },
  });
}

export function useMe() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authService.getMe,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
```

### Store Pattern

```typescript
// client/src/stores/auth.store.ts
import { atom, computed } from 'nanostores';
import { persistentAtom } from '@nanostores/persistent';

export const authStore = {
  // Persistent state (localStorage)
  token: persistentAtom<string | null>('auth_token', null),
  refreshToken: persistentAtom<string | null>('auth_refresh_token', null),
  
  // Volatile state
  user: atom<User | null>(null),
  isLoading: atom<boolean>(false),
  
  // Computed
  isAuthenticated: computed(authStore.user, (user) => user !== null),
  
  // Actions
  setUser(user: User | null) {
    authStore.user.set(user);
  },
  
  setToken(token: string | null) {
    authStore.token.set(token);
  },
  
  async signOut() {
    await authService.signOut();
    authStore.user.set(null);
    authStore.token.set(null);
    authStore.refreshToken.set(null);
  },
};
```

---

## Configuration

### Environment Setup

```typescript
// client/src/config/env.ts

export const config = {
  // Encore API configuration
  encore: {
    // Local development
    local: 'http://localhost:4000',
    
    // Production (auto-generated from Encore)
    production: 'https://clockee-3m52.encr.app',
    
    // Preview environments (PR deployments)
    preview: (pr: number) => `https://pr${pr}-clockee-3m52.encr.app`,
  },
  
  // Current environment
  env: import.meta.env.MODE || 'development',
  
  // Get base URL based on environment
  getBaseUrl(): string {
    if (this.env === 'production') {
      return this.encore.production;
    }
    if (this.env.startsWith('preview')) {
      const pr = this.env.split('-')[1];
      return this.encore.preview(parseInt(pr));
    }
    return this.encore.local;
  },
};

export default config;
```

### Client Initialization

```typescript
// client/src/lib/encore-client.ts
import Client, { Local } from '@/generated/client';
import { authStore } from '@/stores/auth.store';
import { config } from '@/config/env';

let encoreClient: Client | null = null;

export function getEncoreClient(): Client {
  if (!encoreClient) {
    encoreClient = new Client(config.getBaseUrl(), {
      // Auth token from store
      auth: () => authStore.token.get(),
      
      // Optional: custom fetch with error handling
      fetch: async (url, options) => {
        const response = await fetch(url, options);
        
        // Handle 401 (unauthorized)
        if (response.status === 401) {
          // Try to refresh token
          // If refresh fails, sign out user
          authStore.signOut();
        }
        
        return response;
      },
    });
  }
  
  return encoreClient;
}

export default getEncoreClient;
```

---

## Error Handling

### API Error Types

```typescript
// client/src/types/api-errors.ts

export class APIError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'APIError';
  }
}

export class ValidationError extends APIError {
  constructor(
    message: string,
    public fields?: Record<string, string[]>
  ) {
    super(message, 400, 'VALIDATION_ERROR', { fields });
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends APIError {
  constructor(message = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
    this.name = 'UnauthorizedError';
  }
}

export class NotFoundError extends APIError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}
```

### Error Handling Pattern

```typescript
// client/src/lib/api-errors.ts

export async function handleAPIError(response: Response): Promise<never> {
  const errorData = await response.json().catch(() => ({}));
  
  switch (response.status) {
    case 400:
      throw new ValidationError(
        errorData.message || 'Validation failed',
        errorData.fields
      );
    
    case 401:
      throw new UnauthorizedError(errorData.message);
    
    case 403:
      throw new APIError(
        errorData.message || 'Forbidden',
        403,
        'FORBIDDEN'
      );
    
    case 404:
      throw new NotFoundError(errorData.message);
    
    case 500:
      throw new APIError(
        'Internal server error',
        500,
        'INTERNAL_ERROR'
      );
    
    default:
      throw new APIError(
        errorData.message || 'An unexpected error occurred',
        response.status
      );
  }
}
```

---

## Testing Strategy

### Unit Tests

```typescript
// client/src/services/__tests__/auth.service.test.ts

import { authService } from '../auth.service';
import { describe, it, expect, vi } from 'vitest';

describe('authService', () => {
  it('should sign in successfully', async () => {
    const credentials = {
      email: 'test@example.com',
      password: 'password123',
    };
    
    const result = await authService.signIn(credentials);
    
    expect(result.user).toBeDefined();
    expect(result.token).toBeDefined();
  });
  
  it('should handle invalid credentials', async () => {
    const credentials = {
      email: 'test@example.com',
      password: 'wrong',
    };
    
    await expect(authService.signIn(credentials))
      .rejects
      .toThrow(UnauthorizedError);
  });
});
```

### Integration Tests

```typescript
// client/src/__tests__/auth-flow.test.ts

import { test, expect } from '@playwright/test';

test('complete auth flow', async ({ page }) => {
  // Go to sign in page
  await page.goto('/auth/sign-in');
  
  // Fill in credentials
  await page.fill('[name="email"]', 'test@example.com');
  await page.fill('[name="password"]', 'password123');
  
  // Submit form
  await page.click('button[type="submit"]');
  
  // Wait for redirect to dashboard
  await expect(page).toHaveURL('/dashboard');
  
  // Verify user is logged in
  const userMenu = page.locator('[data-testid="user-menu"]');
  await expect(userMenu).toBeVisible();
});
```

---

## Rollback Plan

If backend integration causes issues:

1. **Feature Flags**: Wrap new API calls in feature flags
   ```typescript
   if (FEATURE_FLAGS.USE_REAL_AUTH) {
     return await authService.signIn(credentials);
   } else {
     return await mockAuthService.signIn(credentials);
   }
   ```

2. **Mock Fallback**: Keep mock implementations as fallback
   ```typescript
   try {
     return await realAuthService.getData();
   } catch (error) {
     console.error('API failed, using mock data:', error);
     return mockAuthService.getData();
   }
   ```

3. **Environment Toggle**: Easy switch between mock and real
   ```typescript
   const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK_DATA === 'true';
   ```

---

## Migration Checklist

### Phase 1: Authentication
- [ ] Review generated client methods
- [ ] Update `auth.service.ts` with real API calls
- [ ] Update `use-auth.ts` hook with TanStack Query
- [ ] Update `auth.store.ts` with token management
- [ ] Implement token refresh logic
- [ ] Test sign-in flow
- [ ] Test sign-up flow
- [ ] Test logout flow
- [ ] Test password reset flow
- [ ] Test 2FA flow (if applicable)
- [ ] Test OAuth flows (Google, Microsoft, etc.)

### Phase 2: Organizations
- [ ] Update `organizations.service.ts`
- [ ] Update `use-organizations.ts` hook
- [ ] Update `organizations.store.ts`
- [ ] Test org switcher
- [ ] Test create organization
- [ ] Test update organization
- [ ] Test member management
- [ ] Test invitations

### Phase 3: Dashboard
- [ ] Update `agents.service.ts`
- [ ] Update `use-agents.ts` hook
- [ ] Update `conversations.service.ts`
- [ ] Update `use-conversations.ts` hook
- [ ] Update `dashboard.service.ts`
- [ ] Test all dashboard pages

### Phase 4-6: Remaining Features
- [ ] Notifications
- [ ] Subscriptions & Billing
- [ ] Additional features

---

## Next Steps

1. **Start with Phase 1 (Authentication)** - Most critical
2. **Test thoroughly** before moving to next phase
3. **Document any API discrepancies** between mock and real
4. **Update TODO comments** as features are implemented
5. **Remove mock data** once real API is working

---

**Estimated Total Time:** 20-30 hours  
**Priority:** Authentication (6h) → Organizations (3h) → Dashboard (8h) → Remaining (13h)

**Generated Client Location:** `client/src/generated/client.ts`  
**Client Size:** 156KB  
**Services Available:** 11 services  
**Total Methods:** 100+ API methods

---

*Generated: April 10, 2026*  
*Project: clockee*  
*Backend: Encore.dev (Go)*  
*Client: TypeScript (auto-generated)*
