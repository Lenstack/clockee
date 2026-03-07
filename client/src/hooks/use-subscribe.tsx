import { createServerApi } from "@/lib/api";
import { useMutation } from "@tanstack/react-query";

export const useCreateSubscription = () => {
  return useMutation({
    mutationFn: async ({ organizationId }: { organizationId: string }) => {
      const api = await createServerApi("private");

      return api.subscriptions.CreateCheckoutSession(organizationId, {
        plan_id: "",
        seats: 0,
        success_url: "",
        cancel_url: "",
      });
    },
  });
};
