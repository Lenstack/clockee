import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useGetInvitations = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["invitations", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.authentication.GetInvitations(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        {
          page,
          limit,
        },
      );
    },
  });
};

export const useInviteMember = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: string }) => {
      const api = await createServerApi("private");

      return api.authentication.CreateInvitation(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        {
          email,
          role,
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invitations"],
      });
    },
  });
};

export const useCancelInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ invitationId }: { invitationId: string }) => {
      const api = await createServerApi("private");

      return api.authentication.CancelInvitation(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        invitationId,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invitations"],
      });
    },
  });
};

export const useResendInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ invitationId }: { invitationId: string }) => {
      const api = await createServerApi("private");

      return api.authentication.ResendInvitation(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        invitationId,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invitations"],
      });
    },
  });
};
