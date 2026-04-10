/**
 * Organizations Hooks
 * 
 * Data fetching and mutations for organizations.
 * Handles org listing, switching, creation, and deletion.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createServerApi } from '@/lib/api-client';
import { $currentOrganizationId, setCurrentOrg, clearCurrentOrg } from '@/stores/(organization)/current-org.store';
import { useNavigate } from 'react-router';
import { PRIVATE_ROUTES } from '@/constants/routes';
import { queryKeys } from '@/providers/query-provider';

/**
 * Infinite organizations list with pagination
 */
export const useInfiniteGetOrganizations = (
  limit: number = 20,
  search: string = ''
) => {
  return useInfiniteQuery({
    queryKey: queryKeys.organizations.list(),
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi('private');

      const response = await api.organizations.GetOrganizations({
        page: pageParam,
        limit,
        search,
      });

      return {
        items: response.organizations,
        nextPage:
          response.organizations.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

/**
 * Single page organizations list
 */
export const useGetOrganizations = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: queryKeys.organizations.list(),
    queryFn: async () => {
      const api = await createServerApi('private');
      return api.organizations.GetOrganizations({
        page,
        limit,
      });
    },
  });
};

/**
 * Get single organization by ID
 */
export const useGetOrganization = (organizationId: string | undefined) => {
  return useQuery({
    queryKey: queryKeys.organizations.detail(organizationId || ''),
    queryFn: async () => {
      if (!organizationId) return null;
      const api = await createServerApi('private');
      const response = await api.organizations.GetOrganization(organizationId);
      return response.organization;
    },
    enabled: !!organizationId,
  });
};

/**
 * Create new organization
 */
export const useCreateOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      name,
      slug,
    }: {
      name: string;
      slug: string;
    }) => {
      const api = await createServerApi('private');

      return api.organizations.CreateOrganization({
        name,
        slug,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all() });
    },
  });
};

/**
 * Update existing organization
 */
export const useUpdateOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      name,
      slug,
      image,
      website,
      phone,
      address,
      timezone,
      locale,
      metadata,
      settings,
    }: {
      organizationId: string;
      name: string;
      slug: string;
      image: string;
      website: string;
      phone: string;
      address: string;
      timezone: string;
      locale: string;
      metadata: Record<string, unknown>;
      settings: Record<string, unknown>;
    }) => {
      const api = await createServerApi('private');

      return api.organizations.UpdateOrganization(organizationId, {
        name,
        slug,
        image,
        website,
        phone,
        address,
        timezone,
        locale,
        metadata,
        settings,
      });
    },

    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.detail(variables.organizationId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all() });
    },
  });
};

/**
 * Switch to a different organization
 */
export const useSwitchOrganization = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (organizationId: string) => {
      const api = await createServerApi('private');
      return api.organizations.SwitchOrganization(organizationId);
    },
    onSuccess: (data) => {
      // Update org store
      $currentOrganizationId.set(data.organization_id);
      
      // Update full org context
      setCurrentOrg({
        id: data.organization_id,
        name: '',
        slug: '',
        role: 'member',
        permissions: [],
      });

      // Invalidate org-scoped queries
      queryClient.invalidateQueries({ queryKey: [data.organization_id] });
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all() });

      // Navigate to new org's dashboard
      navigate(`/${data.organization_id}${PRIVATE_ROUTES.DASHBOARD}`, {
        replace: true,
      });
    },
  });
};

/**
 * Delete organization
 */
export const useDeleteOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (organizationId: string) => {
      const api = await createServerApi('private');
      return api.organizations.DeleteOrganization(organizationId);
    },
    onSuccess: () => {
      // Clear current org if it's the one being deleted
      const currentOrgId = $currentOrganizationId.get();
      if (currentOrgId === organizationId) {
        clearCurrentOrg();
      }

      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all() });
    },
  });
};
