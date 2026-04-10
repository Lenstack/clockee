/**
 * Subscription Hooks
 * 
 * Handles subscription data fetching and checkout creation.
 * All queries are org-scoped.
 */

import type { dto } from '@/generated/client';
import { createServerApi } from '@/lib/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/providers/query-provider';

/**
 * Get current organization's subscription
 * Returns null if subscription doesn't exist yet (new organization on free plan)
 */
export const useGetSubscription = (organizationId: string | undefined) => {
  return useQuery({
    queryKey: queryKeys.subscriptions.detail(organizationId || ''),
    queryFn: async () => {
      if (!organizationId) return null;
      try {
        const api = await createServerApi('private');
        const response = await api.subscriptions.GetSubscription(organizationId);
        return response;
      } catch (err) {
        // "not found" is expected for new organizations without subscriptions
        // Don't treat this as a query error - just return null
        if (err instanceof Error && (
          err.message.includes('not_found') || 
          err.message.includes('no rows in result set')
        )) {
          return null;
        }
        throw err; // Re-throw other errors
      }
    },
    enabled: !!organizationId,
  });
};

/**
 * Create checkout session for subscription
 */
export const useCreateSubscription = (organizationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      plan_id,
      seats,
      success_url,
      cancel_url,
    }: dto.CreateCheckoutSessionRequest) => {
      const api = await createServerApi('private');

      return api.subscriptions.CreateCheckoutSession(organizationId, {
        plan_id: plan_id,
        seats: seats,
        success_url: success_url,
        cancel_url: cancel_url,
      });
    },
    onSuccess: (data) => {
      if (data.redirect_url) {
        window.location.href = data.redirect_url;
      }
      
      // Invalidate subscription data
      queryClient.invalidateQueries({
        queryKey: queryKeys.subscriptions.detail(organizationId),
      });
    },
  });
};

/**
 * Get invoices for organization
 */
export const useGetInvoices = (organizationId: string) => {
  return useQuery({
    queryKey: [organizationId, 'invoices'],
    queryFn: async () => {
      const api = await createServerApi('private');
      const { invoices } = await api.subscriptions.GetInvoices(organizationId);
      return invoices;
    },
    enabled: !!organizationId,
  });
};
