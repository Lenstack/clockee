/**
 * Current Organization Store
 * 
 * Stores the full organization context including:
 * - Organization metadata (id, name, slug, image)
 * - User's role in the organization (owner, admin, member, viewer)
 * - User's permissions within the organization
 * 
 * This replaces the bare string atom with a typed, validated object.
 */

import { atom, computed } from 'nanostores';
import type { entities } from '@/generated/client';

/**
 * User's role within an organization
 */
export type OrgRole = 'owner' | 'admin' | 'member' | 'viewer';

/**
 * Full organization context with user's relationship to it
 */
export interface OrgContext {
  /** Organization unique identifier */
  id: string;
  /** Organization display name */
  name: string;
  /** Organization slug (URL-friendly) */
  slug: string;
  /** Current user's role in this organization */
  role: OrgRole;
  /** Permissions granted to user in this organization */
  permissions: string[];
  /** Organization logo/image URL (optional) */
  image?: string;
  /** Whether onboarding is completed for this org */
  onboardingCompleted?: boolean;
}

/**
 * Current organization with full context
 */
export const $currentOrg = atom<OrgContext | null>(null);

/**
 * Legacy support - computed from full org object
 * @deprecated Use $currentOrg instead, or useCurrentOrgId() hook
 */
export const $currentOrganizationId = computed($currentOrg, (org) => org?.id ?? '');

/**
 * Current user's role in the organization
 */
export const $currentUserRole = computed($currentOrg, (org) => org?.role ?? null);

/**
 * Current user's permissions in the organization
 */
export const $userPermissions = computed($currentOrg, (org) => org?.permissions ?? []);

/**
 * Check if user has a specific permission
 * 
 * @param permission - Permission string to check (e.g., 'billing:manage', 'members:invite')
 * @returns true if user has the permission
 * 
 * @example
 * if (hasPermission('billing:manage')) {
 *   return <BillingSettings />;
 * }
 */
export const hasPermission = (permission: string): boolean => {
  const org = $currentOrg.get();
  return org?.permissions.includes(permission) ?? false;
};

/**
 * Check if user has a specific role or higher
 * Role hierarchy: owner > admin > member > viewer
 * 
 * @param requiredRole - Minimum role required
 * @returns true if user has the role or higher
 * 
 * @example
 * if (hasRole('admin')) {
 *   return <AdminPanel />;
 * }
 */
export const hasRole = (requiredRole: OrgRole): boolean => {
  const org = $currentOrg.get();
  if (!org) return false;

  const roleHierarchy: Record<OrgRole, number> = {
    viewer: 0,
    member: 1,
    admin: 2,
    owner: 3,
  };

  return roleHierarchy[org.role] >= roleHierarchy[requiredRole];
};

/**
 * Check if user is an owner of the organization
 */
export const isOwner = (): boolean => {
  const org = $currentOrg.get();
  return org?.role === 'owner';
};

/**
 * Check if user is an admin or owner of the organization
 */
export const isAdminOrOwner = (): boolean => {
  return hasRole('admin');
};

/**
 * Set the current organization with full context
 * 
 * @param org - Organization context object or null to clear
 * 
 * @example
 * setCurrentOrg({
 *   id: 'org_123',
 *   name: 'Acme Inc',
 *   slug: 'acme-inc',
 *   role: 'admin',
 *   permissions: ['billing:manage', 'members:invite'],
 *   image: 'https://...'
 * });
 */
export const setCurrentOrg = (org: OrgContext | null) => {
  $currentOrg.set(org);
};

/**
 * Clear the current organization context
 */
export const clearCurrentOrg = () => {
  $currentOrg.set(null);
};

/**
 * Update specific fields of the current organization
 * 
 * @param updates - Partial org object with fields to update
 * 
 * @example
 * updateCurrentOrg({ onboardingCompleted: true });
 */
export const updateCurrentOrg = (updates: Partial<OrgContext>) => {
  const current = $currentOrg.get();
  if (current) {
    $currentOrg.set({ ...current, ...updates });
  }
};
