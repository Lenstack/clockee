/**
 * Organizations Hook
 * 
 * Phase 6: Organizations - React hook for organization operations
 * Connects to organization store and service, provides state and actions
 * 
 * TODO: Replace mock implementation with real organization logic in Phase 7
 * TODO: Add proper error handling and retry logic
 */

import { useStore } from '@nanostores/react';
import { useCallback, useState } from 'react';
import {
  $organizationsList,
  $currentOrganizationId,
  $currentOrganization,
  $organizationsLoading,
  setOrganizationsList,
  setCurrentOrganizationId,
  clearCurrentOrganization,
  addOrganization,
  updateOrganization as updateOrgInStore,
  removeOrganization,
  setOrganizationsLoading,
  type OrganizationItem,
} from '@/stores/organizations.store';
import {
  getOrganizations,
  getOrganization,
  createOrganization as createOrgService,
  updateOrganization as updateOrgService,
  deleteOrganization as deleteOrgService,
  switchOrganization as switchOrgService,
  type CreateOrganizationRequest,
  type UpdateOrganizationRequest,
  type SwitchOrganizationResponse,
} from '@/services/organizations.service';
import { useNavigate } from 'react-router';
import { PRIVATE_ROUTES } from '@/constants/routes';

/**
 * Organizations hook return type
 */
export interface UseOrganizationsReturn {
  /** List of organizations */
  organizations: OrganizationItem[];
  /** Current organization */
  currentOrganization: OrganizationItem | null;
  /** Current organization ID */
  currentOrganizationId: string;
  /** Whether loading organization list */
  isLoadingList: boolean;
  /** Whether creating organization */
  isCreating: boolean;
  /** Whether updating organization */
  isUpdating: boolean;
  /** Whether deleting organization */
  isDeleting: boolean;
  /** Whether switching organization */
  isSwitching: boolean;
  /** Organizations list refetch function */
  refetch: () => Promise<void>;
  /** Create organization */
  createOrganization: (data: CreateOrganizationRequest) => Promise<OrganizationItem>;
  /** Update organization */
  updateOrganization: (data: UpdateOrganizationRequest) => Promise<OrganizationItem>;
  /** Delete organization */
  deleteOrganization: (organizationId: string) => Promise<void>;
  /** Switch to organization */
  switchOrganization: (organizationId: string) => Promise<SwitchOrganizationResponse>;
  /** Error from last operation */
  error: Error | null;
}

/**
 * Organizations hook
 * 
 * Provides organization state and CRUD operations
 * 
 * @returns Organization state and methods
 * 
 * TODO: Implement real organization fetching
 * TODO: Add infinite scroll pagination support
 */
export const useOrganizations = (): UseOrganizationsReturn => {
  const navigate = useNavigate();
  
  const organizationsList = useStore($organizationsList);
  const currentOrganizationId = useStore($currentOrganizationId);
  const currentOrganization = useStore($currentOrganization);
  const loading = useStore($organizationsLoading);

  const [error, setError] = useState<Error | null>(null);

  /**
   * Refetch organizations list
   */
  const refetch = useCallback(async () => {
    setOrganizationsLoading('list', true);
    setError(null);
    
    try {
      // TODO: Replace with real fetch
      const result = await getOrganizations({ page: 1, limit: 20 });
      setOrganizationsList(result.items, result.hasMore);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch organizations');
      setError(error);
      throw error;
    } finally {
      setOrganizationsLoading('list', false);
    }
  }, []);

  /**
   * Create organization
   * 
   * @param data - Organization creation data
   * @returns Created organization
   */
  const createOrganization = useCallback(async (data: CreateOrganizationRequest): Promise<OrganizationItem> => {
    setOrganizationsLoading('create', true);
    setError(null);
    
    try {
      // TODO: Replace with real creation
      const org = await createOrgService(data);
      addOrganization(org);
      return org;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to create organization');
      setError(error);
      throw error;
    } finally {
      setOrganizationsLoading('create', false);
    }
  }, []);

  /**
   * Update organization
   * 
   * @param data - Organization update data
   * @returns Updated organization
   */
  const updateOrganization = useCallback(async (data: UpdateOrganizationRequest): Promise<OrganizationItem> => {
    setOrganizationsLoading('update', true);
    setError(null);
    
    try {
      // TODO: Replace with real update
      const org = await updateOrgService(data);
      updateOrgInStore(data.organizationId, org);
      return org;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to update organization');
      setError(error);
      throw error;
    } finally {
      setOrganizationsLoading('update', false);
    }
  }, []);

  /**
   * Delete organization
   * 
   * @param organizationId - Organization ID to delete
   */
  const deleteOrganization = useCallback(async (organizationId: string): Promise<void> => {
    setOrganizationsLoading('delete', true);
    setError(null);
    
    try {
      // TODO: Replace with real deletion
      await deleteOrgService(organizationId);
      removeOrganization(organizationId);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to delete organization');
      setError(error);
      throw error;
    } finally {
      setOrganizationsLoading('delete', false);
    }
  }, []);

  /**
   * Switch to organization
   * 
   * @param organizationId - Organization ID to switch to
   * @returns Switch response
   */
  const switchOrganization = useCallback(async (organizationId: string): Promise<SwitchOrganizationResponse> => {
    setOrganizationsLoading('switch', true);
    setError(null);
    
    try {
      // TODO: Replace with real switch
      const result = await switchOrgService(organizationId);
      
      // Update store
      setCurrentOrganizationId(organizationId);
      
      // Invalidate org-scoped queries (TODO: implement query invalidation)
      
      // Navigate to new org's dashboard
      navigate(`/${organizationId}${PRIVATE_ROUTES.DASHBOARD}`, {
        replace: true,
      });
      
      return result;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to switch organization');
      setError(error);
      throw error;
    } finally {
      setOrganizationsLoading('switch', false);
    }
  }, [navigate]);

  return {
    organizations: organizationsList.items,
    currentOrganization,
    currentOrganizationId,
    isLoadingList: loading.list,
    isCreating: loading.create,
    isUpdating: loading.update,
    isDeleting: loading.delete,
    isSwitching: loading.switch,
    refetch,
    createOrganization,
    updateOrganization,
    deleteOrganization,
    switchOrganization,
    error,
  };
};

/**
 * Hook for infinite organizations list with pagination
 * 
 * @param limit - Items per page (default: 20)
 * @param search - Search query (default: '')
 * @returns Pagination state and methods
 * 
 * TODO: Implement proper infinite scroll
 */
export const useInfiniteGetOrganizations = (
  limit: number = 20,
  search: string = ''
): {
  data: {
    pages: { items: OrganizationItem[] }[];
  } | null;
  fetchNextPage: () => Promise<void>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  isError: boolean;
  refetch: () => Promise<void>;
} => {
  const {
    organizations,
    isLoadingList,
    refetch,
  } = useOrganizations();

  const [page, setPage] = useState(1);
  const [error, setError] = useState<Error | null>(null);

  const hasMore = organizations.length >= page * limit;
  const isLoading = isLoadingList && page === 1;
  const isError = error !== null;

  const fetchNextPage = useCallback(async () => {
    if (!hasMore) return;
    
    setPage((prev) => prev + 1);
    // In real implementation, this would fetch next page
    // For mock, we just increment page counter
  }, [hasMore]);

  return {
    data: {
      pages: [{ items: organizations }],
    },
    fetchNextPage,
    hasNextPage: hasMore,
    isFetchingNextPage: false,
    isLoading,
    isError,
    refetch: async () => {
      setPage(1);
      await refetch();
    },
  };
};

/**
 * Hook for creating organization
 * 
 * @returns Mutation function and state
 */
export const useCreateOrganization = () => {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const { createOrganization } = useOrganizations();

  const mutateAsync = useCallback(async (data: CreateOrganizationRequest) => {
    setIsPending(true);
    setError(null);
    try {
      return await createOrganization(data);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to create organization');
      setError(error);
      throw error;
    } finally {
      setIsPending(false);
    }
  }, [createOrganization]);

  return {
    mutateAsync,
    isPending,
    error,
  };
};

/**
 * Hook for updating organization
 * 
 * @returns Mutation function and state
 */
export const useUpdateOrganization = () => {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const { updateOrganization } = useOrganizations();

  const mutateAsync = useCallback(async (data: UpdateOrganizationRequest) => {
    setIsPending(true);
    setError(null);
    try {
      return await updateOrganization(data);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to update organization');
      setError(error);
      throw error;
    } finally {
      setIsPending(false);
    }
  }, [updateOrganization]);

  return {
    mutateAsync,
    isPending,
    error,
  };
};

/**
 * Hook for switching organization
 * 
 * @returns Mutation function and state
 */
export const useSwitchOrganization = () => {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const { switchOrganization } = useOrganizations();

  const mutate = useCallback(async (organizationId: string) => {
    setIsPending(true);
    setError(null);
    try {
      return await switchOrganization(organizationId);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to switch organization');
      setError(error);
      throw error;
    } finally {
      setIsPending(false);
    }
  }, [switchOrganization]);

  return {
    mutate,
    isPending,
    error,
  };
};

/**
 * Hook for deleting organization
 * 
 * @returns Mutation function and state
 */
export const useDeleteOrganization = () => {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const { deleteOrganization } = useOrganizations();

  const mutate = useCallback(async (organizationId: string) => {
    setIsPending(true);
    setError(null);
    try {
      await deleteOrganization(organizationId);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to delete organization');
      setError(error);
      throw error;
    } finally {
      setIsPending(false);
    }
  }, [deleteOrganization]);

  return {
    mutate,
    isPending,
    error,
  };
};
