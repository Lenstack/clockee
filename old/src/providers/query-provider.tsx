/**
 * Query Provider Configuration
 * 
 * Creates and configures the TanStack Query client for the application.
 * Includes optimal settings for SaaS applications with multi-tenant data.
 */

import { QueryClient } from '@tanstack/react-query';

/**
 * Query Client Instance
 * 
 * Configuration:
 * - suspense: true - Enable React Suspense for loading states
 * - staleTime: 5 minutes - Data is fresh for 5 minutes
 * - gcTime: 10 minutes - Cache persists for 10 minutes after unmount
 * - retry: 1 - Retry failed requests once
 * - refetchOnWindowFocus: false - Don't refocus on window focus (manual control)
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Enable Suspense for better loading UX
      suspense: true,

      // Data is considered fresh for 5 minutes
      staleTime: 5 * 60 * 1000,

      // Cache persists for 10 minutes after component unmounts
      gcTime: 10 * 60 * 1000,

      // Retry failed requests once before showing error
      retry: 1,

      // Don't automatically refetch on window focus (we'll control this manually)
      refetchOnWindowFocus: false,

      // Timeout for requests (30 seconds)
      retryDelay: 1000,
    },
    mutations: {
      // Retry mutations once before showing error
      retry: 1,
    },
  },
});

/**
 * Organize query keys for consistent invalidation
 * 
 * @example
 * // Create query key
 * queryKey: queryKeys.contacts.list(orgId)
 * 
 * // Invalidate all contact queries for an org
 * queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all(orgId) })
 */
export const queryKeys = {
  /** Authentication keys */
  auth: {
    all: () => ['auth'] as const,
    me: () => ['auth', 'me'] as const,
    session: () => ['auth', 'session'] as const,
  },

  /** Organization keys */
  organizations: {
    all: () => ['organizations'] as const,
    list: () => ['organizations', 'list'] as const,
    detail: (orgId: string) => ['organizations', orgId] as const,
    /** Org-scoped queries (includes orgId as first element) */
    scoped: (orgId: string) => [orgId, 'organizations'] as const,
  },

  /** Subscription keys */
  subscriptions: {
    all: () => ['subscriptions'] as const,
    detail: (orgId: string) => ['subscriptions', orgId] as const,
    /** Org-scoped */
    scoped: (orgId: string) => [orgId, 'subscriptions'] as const,
  },

  /** Contacts/Customers keys */
  contacts: {
    all: () => ['contacts'] as const,
    /** Org-scoped */
    scoped: (orgId: string) => [orgId, 'contacts'] as const,
    list: (orgId: string, page?: number) => [orgId, 'contacts', 'list', page] as const,
    detail: (orgId: string, contactId: string) => [orgId, 'contacts', contactId] as const,
  },

  /** Conversations keys */
  conversations: {
    all: () => ['conversations'] as const,
    /** Org-scoped */
    scoped: (orgId: string) => [orgId, 'conversations'] as const,
    list: (orgId: string, filters?: Record<string, unknown>) =>
      [orgId, 'conversations', 'list', filters] as const,
    detail: (orgId: string, conversationId: string) =>
      [orgId, 'conversations', conversationId] as const,
  },

  /** Calendar keys */
  calendar: {
    all: () => ['calendar'] as const,
    /** Org-scoped */
    scoped: (orgId: string) => [orgId, 'calendar'] as const,
    events: (orgId: string, startDate: string, endDate: string) =>
      [orgId, 'calendar', 'events', startDate, endDate] as const,
  },

  /** Agents keys */
  agents: {
    all: () => ['agents'] as const,
    /** Org-scoped */
    scoped: (orgId: string) => [orgId, 'agents'] as const,
    list: (orgId: string) => [orgId, 'agents', 'list'] as const,
    detail: (orgId: string, agentId: string) => [orgId, 'agents', agentId] as const,
  },

  /** Members keys */
  members: {
    all: () => ['members'] as const,
    /** Org-scoped */
    scoped: (orgId: string) => [orgId, 'members'] as const,
    list: (orgId: string) => [orgId, 'members', 'list'] as const,
    invitations: (orgId: string) => [orgId, 'members', 'invitations'] as const,
  },

  /** Plans/Pricing keys */
  plans: {
    all: () => ['plans'] as const,
    list: () => ['plans', 'list'] as const,
  },
};

/**
 * Invalidate all queries for a specific organization
 * Use when switching organizations
 */
export const invalidateOrgQueries = (orgId: string) => {
  queryClient.invalidateQueries({ queryKey: [orgId] });
};

/**
 * Invalidate all organization-related queries
 * Use after creating/deleting an organization
 */
export const invalidateAllOrgQueries = () => {
  queryClient.invalidateQueries({ queryKey: ['organizations'] });
};
