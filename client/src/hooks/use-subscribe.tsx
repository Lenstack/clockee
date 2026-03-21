import { createServerApi } from "@/lib/api";
import { useMutation } from "@tanstack/react-query";

export const useCreateSubscription = (organizationId: string) => {
  return useMutation({
    mutationFn: async ({
      planId,
      seats,
      successUrl,
      cancelUrl,
    }: {
      organizationId: string;
      planId: string;
      seats: number;
      successUrl: string;
      cancelUrl: string;
    }) => {
      const api = await createServerApi("private");

      return api.subscriptions.CreateCheckoutSession(organizationId, {
        plan_id: planId,
        seats: seats,
        success_url: successUrl,
        cancel_url: cancelUrl,
      });
    },
  });
};
