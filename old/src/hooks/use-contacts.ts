/**
 * Contacts Hooks - STUBS
 * 
 * Backend API endpoints not implemented yet:
 * - GetCustomers
 * - CreateCustomer
 * - UpdateCustomer
 * - DeleteCustomer
 */

import { useCurrentOrgId } from '@/contexts/current-org-context';
import { queryKeys } from '@/providers/query-provider';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createServerApi } from '@/lib/api-client';

/**
 * Get contacts list with infinite scroll
 * TODO: Implement when backend GetCustomers endpoint is ready
 */
export const useInfiniteGetContacts = (
  _organizationId: string,
  _limit: number = 20,
  _search: string = ''
) => {
  return {
    data: { pages: [] },
    fetchNextPage: () => {},
    hasNextPage: false,
    isLoading: false,
    isError: false,
  };
};

/**
 * Get single page of contacts
 * TODO: Implement when backend GetCustomers endpoint is ready
 */
export const useGetContacts = ({
  _page,
  _limit,
  _search,
}: {
  page: number;
  limit: number;
  search?: string;
}) => {
  return { data: null, isLoading: false, error: null };
};

/**
 * Create new contact
 * TODO: Implement when backend CreateCustomer endpoint is ready
 */
export const useCreateContact = () => {
  return { mutate: () => {}, mutateAsync: async () => ({}), isPending: false };
};

/**
 * Update existing contact
 * TODO: Implement when backend UpdateCustomer endpoint is ready
 */
export const useUpdateContact = () => {
  return { mutate: () => {}, isPending: false };
};

/**
 * Delete contact
 * TODO: Implement when backend DeleteCustomer endpoint is ready
 */
export const useDeleteContact = () => {
  return { mutate: () => {}, isPending: false };
};
