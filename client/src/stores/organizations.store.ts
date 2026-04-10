/**
 * Organizations Store
 * 
 * Phase 6: Organizations - Nanostore for organization state management
 * Stores organization list, current organization, and loading states
 * 
 * TODO: Replace mock data with real organization logic in Phase 7
 * TODO: Implement organization persistence and sync
 */

import { persistentAtom, persistentMap } from '@nanostores/persistent';
import { computed, map } from 'nanostores';

/**
 * Organization interface matching backend DTO
 */
export interface Organization {
  id: string;
  name: string;
  slug: string;
  image?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  timezone?: string | null;
  locale?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Organization with extended client-side data
 */
export interface OrganizationItem extends Organization {
  role?: string;
  permissions?: string[];
}

/**
 * Organization list state
 */
export interface OrganizationsListState {
  items: OrganizationItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/**
 * Organization store state
 */
export interface OrganizationsStoreState {
  list: OrganizationsListState;
  current: OrganizationItem | null;
  loading: boolean;
  error: string | null;
}

/**
 * Organizations list - persisted for quick recovery
 * TODO: Implement proper pagination state
 */
export const $organizationsList = persistentMap<OrganizationsListState>(
  'organizations:list',
  {
    items: [],
    total: 0,
    page: 1,
    limit: 20,
    hasMore: false,
  },
  {
    encode: JSON.stringify,
    decode: JSON.parse,
  }
);

/**
 * Current organization ID - persisted across sessions
 * TODO: Sync with backend on org switch
 */
export const $currentOrganizationId = persistentAtom<string>(
  'organizations:current-id',
  '',
  {
    encode: JSON.stringify,
    decode: JSON.parse,
  }
);

/**
 * Current organization item - computed from list and current ID
 */
export const $currentOrganization = computed(
  [$organizationsList, $currentOrganizationId],
  (list, currentId) => {
    if (!currentId) return null;
    return list.items.find((org) => org.id === currentId) || null;
  }
);

/**
 * Loading state for organization operations
 */
export const $organizationsLoading = map<{
  list: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  switch: boolean;
}>({
  list: false,
  create: false,
  update: false,
  delete: false,
  switch: false,
});

/**
 * Set organizations list
 * 
 * @param items - Organization items to set
 * @param hasMore - Whether there are more pages
 * 
 * TODO: Add deduplication logic
 */
export function setOrganizationsList(items: OrganizationItem[], hasMore: boolean = false) {
  const currentItems = $organizationsList.get();
  $organizationsList.set({
    items: currentItems.page === 1 ? items : [...currentItems.items, ...items],
    total: hasMore ? currentItems.total + items.length : items.length,
    page: hasMore ? currentItems.page + 1 : 1,
    limit: currentItems.limit,
    hasMore,
  });
}

/**
 * Set current organization ID
 * 
 * @param orgId - Organization ID to set as current
 * 
 * TODO: Validate org exists before setting
 */
export function setCurrentOrganizationId(orgId: string) {
  $currentOrganizationId.set(orgId);
}

/**
 * Clear current organization (logout/org deleted)
 */
export function clearCurrentOrganization() {
  $currentOrganizationId.set('');
}

/**
 * Add organization to list
 * 
 * @param org - Organization to add
 * 
 * TODO: Check for duplicates
 */
export function addOrganization(org: OrganizationItem) {
  const current = $organizationsList.get();
  $organizationsList.set({
    ...current,
    items: [org, ...current.items],
    total: current.total + 1,
  });
}

/**
 * Update organization in list
 * 
 * @param orgId - Organization ID to update
 * @param updates - Partial organization data to update
 * 
 * TODO: Optimistic update with rollback on error
 */
export function updateOrganization(orgId: string, updates: Partial<OrganizationItem>) {
  const current = $organizationsList.get();
  const updatedItems = current.items.map((org) =>
    org.id === orgId ? { ...org, ...updates } : org
  );
  $organizationsList.set({
    ...current,
    items: updatedItems,
  });
  
  // Update current if it's the one being updated
  const currentOrgId = $currentOrganizationId.get();
  if (currentOrgId === orgId) {
    const currentOrg = $currentOrganization.get();
    if (currentOrg) {
      // Update current org in store
    }
  }
}

/**
 * Remove organization from list
 * 
 * @param orgId - Organization ID to remove
 * 
 * TODO: Clear current if removed org is current
 */
export function removeOrganization(orgId: string) {
  const current = $organizationsList.get();
  const currentOrgId = $currentOrganizationId.get();
  
  $organizationsList.set({
    ...current,
    items: current.items.filter((org) => org.id !== orgId),
    total: current.total - 1,
  });
  
  // Clear current if it was removed
  if (currentOrgId === orgId) {
    clearCurrentOrganization();
  }
}

/**
 * Set loading state
 * 
 * @param operation - Operation name (list, create, update, delete, switch)
 * @param loading - Loading state
 */
export function setOrganizationsLoading(
  operation: 'list' | 'create' | 'update' | 'delete' | 'switch',
  loading: boolean
) {
  $organizationsLoading.setKey(operation, loading);
}

/**
 * Mock organizations for UI testing
 * TODO: Remove when implementing real organization fetching
 */
export const MOCK_ORGANIZATIONS: OrganizationItem[] = [
  {
    id: 'org-1',
    name: 'Acme Corporation',
    slug: 'acme-corporation',
    image: null,
    website: 'https://acme.example.com',
    phone: '+1-555-0100',
    address: '123 Business Ave, Tech City, TC 12345',
    timezone: 'America/New_York',
    locale: 'en-US',
    role: 'owner',
    permissions: ['all'],
  },
  {
    id: 'org-2',
    name: 'Stark Industries',
    slug: 'stark-industries',
    image: null,
    website: 'https://stark.example.com',
    phone: '+1-555-0200',
    address: '456 Innovation Blvd, Malibu, CA 90265',
    timezone: 'America/Los_Angeles',
    locale: 'en-US',
    role: 'admin',
    permissions: ['manage_users', 'manage_settings', 'view_analytics'],
  },
  {
    id: 'org-3',
    name: 'Wayne Enterprises',
    slug: 'wayne-enterprises',
    image: null,
    website: 'https://wayne.example.com',
    phone: '+1-555-0300',
    address: '789 Gotham Plaza, Gotham, NY 10001',
    timezone: 'America/New_York',
    locale: 'en-US',
    role: 'member',
    permissions: ['view_analytics'],
  },
];

/**
 * Initialize store with mock data for UI testing
 * TODO: Remove in production
 */
export function initializeOrganizationsWithMock() {
  $organizationsList.set({
    items: MOCK_ORGANIZATIONS,
    total: MOCK_ORGANIZATIONS.length,
    page: 1,
    limit: 20,
    hasMore: false,
  });
  
  // Set first org as current if none set
  if (!$currentOrganizationId.get() && MOCK_ORGANIZATIONS.length > 0) {
    setCurrentOrganizationId(MOCK_ORGANIZATIONS[0].id);
  }
}
