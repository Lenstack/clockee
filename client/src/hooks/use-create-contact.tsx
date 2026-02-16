import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useCreateContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      name,
      email,
      phone,
      address,
      notes,
    }: {
      name: string;
      email: string;
      phone: string;
      address: string;
      notes: string;
    }) => {
      const api = await createServerApi("private");

      return api.scheduling.CreateCustomer({
        name,
        email,
        phone,
        address,
        notes,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["contacts"],
      });
    },
  });
};
