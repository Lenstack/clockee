# Phase 2: Organizations Integration Plan

**Status:** Ready to Begin  
**Estimated Time:** 2-3 hours  
**Priority:** High (depends on Auth)

---

## Overview

Organizations are managed through the `authentication` service in Encore's generated client. This phase integrates organization management with real API calls.

---

## API Methods Available

From Encore's generated client:

```typescript
// Already in auth service
await encoreClient.authentication.GetOrganizations()
await encoreClient.authentication.GetOrganization(id)
await encoreClient.authentication.CreateOrganization(params)
await encoreClient.authentication.UpdateOrganization(id, params)
await encoreClient.authentication.DeleteOrganization(id)
await encoreClient.authentication.SwitchOrganization(id)
await encoreClient.authentication.GetMembers(orgId)
await encoreClient.authentication.CreateInvitation(orgId, params)
await encoreClient.authentication.GetInvitations(orgId)
await encoreClient.authentication.CancelInvitation(orgId, id)
await encoreClient.authentication.AcceptInvitation(orgId, id)
await encoreClient.authentication.RejectInvitation(orgId, id)
await encoreClient.authentication.DeleteMember(orgId, id)
await encoreClient.authentication.UpdateMemberRole(orgId, id, role)
```

---

## Implementation Plan

### Step 1: Update Organizations Service (30 min)

**File:** `client/src/services/organizations.service.ts`

Replace mock implementation with real API:

```typescript
import { createServerApi } from '@/lib/encore-client';

export const organizationsService = {
  async getOrganizations() {
    const api = await createServerApi('private');
    const response = await api.authentication.GetOrganizations();
    return response.organizations.map(org => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      role: org.role,
      avatarUrl: org.avatar_url,
    }));
  },

  async createOrganization(name: string, slug?: string) {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateOrganization({ name, slug });
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
    };
  },

  async updateOrganization(id: string, params) {
    const api = await createServerApi('private');
    const response = await api.authentication.UpdateOrganization(id, params);
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
    };
  },

  async deleteOrganization(id: string) {
    const api = await createServerApi('private');
    await api.authentication.DeleteOrganization(id);
  },

  async switchOrganization(id: string) {
    const api = await createServerApi('private');
    await api.authentication.SwitchOrganization(id);
  },

  async getMembers(orgId: string) {
    const api = await createServerApi('private');
    const response = await api.authentication.GetMembers(orgId);
    return response.members.map(member => ({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      avatarUrl: member.avatar_url,
    }));
  },

  async inviteMember(orgId: string, email: string, role: string) {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateInvitation(orgId, {
      email,
      role,
    });
    return {
      id: response.invitation.id,
      email: response.invitation.email,
      role: response.invitation.role,
    };
  },
};
```

---

### Step 2: Create React Hooks (45 min)

**File:** `client/src/hooks/use-organizations.ts`

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { organizationsService } from '@/services/organizations.service';
import { authStore } from '@/stores/auth.store';

/**
 * Get all organizations
 */
export function useOrganizationsList() {
  return useQuery({
    queryKey: ['organizations', 'list'],
    queryFn: organizationsService.getOrganizations,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Create organization
 */
export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ name, slug }: { name: string; slug?: string }) =>
      organizationsService.createOrganization(name, slug),
    onSuccess: (data) => {
      // Invalidate organizations list
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      
      // Update auth store
      const currentOrgs = authStore.getState().organizations;
      authStore.setOrganizations([...currentOrgs, data as any]);
    },
  });
}

/**
 * Update organization
 */
export function useUpdateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...params }: any) =>
      organizationsService.updateOrganization(id, params),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['organizations', id] });
      queryClient.invalidateQueries({ queryKey: ['organizations', 'list'] });
    },
  });
}

/**
 * Delete organization
 */
export function useDeleteOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => organizationsService.deleteOrganization(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations', 'list'] });
    },
  });
}

/**
 * Switch organization
 */
export function useSwitchOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => organizationsService.switchOrganization(id),
    onSuccess: (_, orgId) => {
      // Update current org in store
      const orgs = authStore.getState().organizations;
      const org = orgs.find(o => o.id === orgId);
      if (org) {
        authStore.setCurrentOrg(org);
      }
      
      // Invalidate queries
      queryClient.invalidateQueries();
    },
  });
}

/**
 * Get organization members
 */
export function useOrganizationMembers(orgId: string) {
  return useQuery({
    queryKey: ['organizations', orgId, 'members'],
    queryFn: () => organizationsService.getMembers(orgId),
    enabled: !!orgId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Invite member
 */
export function useInviteMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, email, role }: any) =>
      organizationsService.inviteMember(orgId, email, role),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'invitations'] });
    },
  });
}
```

---

### Step 3: Update Organizations Page (45 min)

**File:** `client/src/pages/protected/organizations/organizations.tsx`

Update to use real hooks:

```typescript
import { 
  useOrganizationsList,
  useCreateOrganization,
  useDeleteOrganization,
} from '@/hooks/use-organizations';

function OrganizationsPage() {
  const { data: organizations, isLoading } = useOrganizationsList();
  const createOrg = useCreateOrganization();
  const deleteOrg = useDeleteOrganization();

  const handleDelete = (id: string) => {
    if (confirm('Are you sure?')) {
      deleteOrg.mutate(id);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div>
      <h1>Organizations</h1>
      {organizations?.map(org => (
        <div key={org.id}>
          <h3>{org.name}</h3>
          <p>Role: {org.role}</p>
          <Button onClick={() => handleDelete(org.id)}>Delete</Button>
        </div>
      ))}
    </div>
  );
}
```

---

### Step 4: Update Org Switcher Component (30 min)

**File:** `client/src/components/business/org-switcher.tsx`

```typescript
import { useOrganizationsList, useSwitchOrganization } from '@/hooks/use-organizations';
import { authStore } from '@/stores/auth.store';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

export function OrgSwitcher() {
  const { data: organizations } = useOrganizationsList();
  const switchOrg = useSwitchOrganization();
  const currentOrg = authStore.currentOrg.get();

  const handleSwitch = (orgId: string) => {
    switchOrg.mutate(orgId);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          {currentOrg?.name || 'Select Org'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {organizations?.map(org => (
          <DropdownMenuItem
            key={org.id}
            onClick={() => handleSwitch(org.id)}
          >
            {org.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

---

### Step 5: Test Integration (30 min)

#### Test Scenarios

1. **Get Organizations**
   - Navigate to orgs page
   - Should list all user's orgs

2. **Create Organization**
   - Click "Create Org"
   - Fill form
   - Submit
   - Should appear in list

3. **Switch Organization**
   - Use org switcher
   - Select different org
   - Should update current org
   - Should refresh data

4. **Delete Organization**
   - Click delete
   - Confirm
   - Should remove from list

---

## Files to Update

| File | Action | Time |
|------|--------|------|
| `services/organizations.service.ts` | Replace mock | 30 min |
| `hooks/use-organizations.ts` | Create | 45 min |
| `pages/protected/organizations/` | Update | 45 min |
| `components/business/org-switcher.tsx` | Update | 30 min |
| **Testing** | Manual | 30 min |
| **Total** | | **3 hours** |

---

## Success Criteria

- [ ] Organizations load from real API
- [ ] Create organization works
- [ ] Switch organization works
- [ ] Delete organization works
- [ ] Members list works
- [ ] Invitations work
- [ ] No TypeScript errors
- [ ] Build passes

---

**Ready to begin Phase 2!**

