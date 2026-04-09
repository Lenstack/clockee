import type { dto } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { useMutation, useQuery } from "@tanstack/react-query";

export const useGetSubscription = (organizationId: string) => {
  return useQuery({
    queryKey: ["subscription", organizationId],
    queryFn: async () => {
      const api = await createServerApi("private");

      return api.subscriptions.GetSubscription(organizationId);
    },
  });
};

export const useCreateSubscription = (organizationId: string) => {
  return useMutation({
    mutationFn: async ({
      plan_id,
      seats,
      success_url,
      cancel_url,
    }: dto.CreateCheckoutSessionRequest) => {
      const api = await createServerApi("private");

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
    },
  });
};
