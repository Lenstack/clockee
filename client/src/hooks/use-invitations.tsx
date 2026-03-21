import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useGetInvitations = ({
  organizationId,
  page,
  limit,
}: {
  organizationId: string;
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["invitations", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.authentication.GetInvitations(organizationId, {
        page,
        limit,
      });
    },
  });
};

export const useInviteMember = (organizationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: string }) => {
      const api = await createServerApi("private");

      return api.authentication.CreateInvitation(organizationId, {
        email,
        role,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invitations"],
      });
    },
  });
};

export const useCancelInvitation = (organizationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ invitationId }: { invitationId: string }) => {
      const api = await createServerApi("private");

      return api.authentication.CancelInvitation(organizationId, invitationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invitations"],
      });
    },
  });
};

export const useResendInvitation = (organizationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ invitationId }: { invitationId: string }) => {
      const api = await createServerApi("private");

      return api.authentication.ResendInvitation(organizationId, invitationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invitations"],
      });
    },
  });
};
