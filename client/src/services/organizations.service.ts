/**
 * Organizations Service
 * 
 * Phase 6: Organizations - Service layer for organization operations
 * All functions return mock data for UI testing
 * 
 * TODO: Replace with actual API calls to organization endpoints in Phase 7
 * TODO: Implement proper error handling and retry logic
 */

import type { Organization, OrganizationItem } from '@/stores/organizations.store';

/**
 * Request for creating an organization
 */
export interface CreateOrganizationRequest {
  name: string;
  slug: string;
}

/**
 * Request for updating an organization
 */
export interface UpdateOrganizationRequest {
  organizationId: string;
  name?: string;
  slug?: string;
  image?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  timezone?: string | null;
  locale?: string | null;
  metadata?: Record<string, unknown>;
  settings?: Record<string, unknown>;
}

/**
 * Response for switching organization
 */
export interface SwitchOrganizationResponse {
  organization_id: string;
  redirect_path?: string;
}

/**
 * Get all organizations with pagination
 * 
 * @param page - Page number (1-indexed)
 * @param limit - Items per page
 * @param search - Optional search query
 * @returns List of organizations
 * 
 * TODO: Implement API call to GET /organizations endpoint
 */
export async function getOrganizations({
  page = 1,
  limit = 20,
  search = '',
}: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<{ items: OrganizationItem[]; total: number; hasMore: boolean }> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.organizations.getOrganizations({ page, limit, search });
  
  console.log('[OrganizationService] Mock get organizations:', { page, limit, search });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  // Import mock data
  const { MOCK_ORGANIZATIONS } = await import('@/stores/organizations.store');
  
  // Filter by search if provided
  let filtered = MOCK_ORGANIZATIONS;
  if (search) {
    const searchLower = search.toLowerCase();
    filtered = MOCK_ORGANIZATIONS.filter(
      (org) =>
        org.name.toLowerCase().includes(searchLower) ||
        org.slug.toLowerCase().includes(searchLower)
    );
  }
  
  // Paginate
  const start = (page - 1) * limit;
  const end = start + limit;
  const paginated = filtered.slice(start, end);
  
  return {
    items: paginated,
    total: filtered.length,
    hasMore: end < filtered.length,
  };
}

/**
 * Get single organization by ID
 * 
 * @param organizationId - Organization ID
 * @returns Organization details
 * 
 * TODO: Implement API call to GET /organizations/:id endpoint
 */
export async function getOrganization(organizationId: string): Promise<OrganizationItem | null> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.organizations.getOrganization(organizationId);
  
  console.log('[OrganizationService] Mock get organization:', organizationId);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  // Import mock data
  const { MOCK_ORGANIZATIONS } = await import('@/stores/organizations.store');
  
  return MOCK_ORGANIZATIONS.find((org) => org.id === organizationId) || null;
}

/**
 * Create new organization
 * 
 * @param request - Organization creation data
 * @returns Created organization
 * 
 * TODO: Implement API call to POST /organizations endpoint
 */
export async function createOrganization(request: CreateOrganizationRequest): Promise<OrganizationItem> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.organizations.createOrganization(request);
  
  console.log('[OrganizationService] Mock create organization:', request);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 800));
  
  // Mock: Generate new organization
  const newOrg: OrganizationItem = {
    id: `org-${Date.now()}`,
    name: request.name,
    slug: request.slug,
    image: null,
    website: null,
    phone: null,
    address: null,
    timezone: 'UTC',
    locale: 'en-US',
    role: 'owner',
    permissions: ['all'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  return newOrg;
}

/**
 * Update existing organization
 * 
 * @param request - Organization update data
 * @returns Updated organization
 * 
 * TODO: Implement API call to PUT /organizations/:id endpoint
 */
export async function updateOrganization(request: UpdateOrganizationRequest): Promise<OrganizationItem> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.organizations.updateOrganization(request.organizationId, request);
  
  console.log('[OrganizationService] Mock update organization:', request);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 800));
  
  // Import mock data
  const { MOCK_ORGANIZATIONS } = await import('@/stores/organizations.store');
  
  // Find existing org
  const existing = MOCK_ORGANIZATIONS.find((org) => org.id === request.organizationId);
  if (!existing) {
    throw new Error('Organization not found');
  }
  
  // Mock: Return updated organization
  const updated: OrganizationItem = {
    ...existing,
    name: request.name ?? existing.name,
    slug: request.slug ?? existing.slug,
    image: request.image !== undefined ? request.image : existing.image,
    website: request.website !== undefined ? request.website : existing.website,
    phone: request.phone !== undefined ? request.phone : existing.phone,
    address: request.address !== undefined ? request.address : existing.address,
    timezone: request.timezone ?? existing.timezone,
    locale: request.locale ?? existing.locale,
    updatedAt: new Date().toISOString(),
  };
  
  return updated;
}

/**
 * Delete organization
 * 
 * @param organizationId - Organization ID to delete
 * 
 * TODO: Implement API call to DELETE /organizations/:id endpoint
 * TODO: Handle cascade deletion of org-related data
 */
export async function deleteOrganization(organizationId: string): Promise<void> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // await api.organizations.deleteOrganization(organizationId);
  
  console.log('[OrganizationService] Mock delete organization:', organizationId);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 800));
  
  // Mock: Always succeed
}

/**
 * Switch to a different organization
 * 
 * @param organizationId - Organization ID to switch to
 * @returns Switch response with redirect info
 * 
 * TODO: Implement API call to POST /organizations/:id/switch endpoint
 * TODO: Invalidate org-scoped queries on switch
 */
export async function switchOrganization(organizationId: string): Promise<SwitchOrganizationResponse> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.organizations.switchOrganization(organizationId);
  
  console.log('[OrganizationService] Mock switch organization:', organizationId);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  // Import mock data
  const { MOCK_ORGANIZATIONS } = await import('@/stores/organizations.store');
  
  // Validate org exists
  const org = MOCK_ORGANIZATIONS.find((o) => o.id === organizationId);
  if (!org) {
    throw new Error('Organization not found');
  }
  
  return {
    organization_id: organizationId,
    redirect_path: `/${organizationId}/dashboard`,
  };
}
