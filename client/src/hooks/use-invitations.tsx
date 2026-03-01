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
        "095285f6-a7b5-4486-a817-c4078ed331fe",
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
        "095285f6-a7b5-4486-a817-c4078ed331fe",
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
        "095285f6-a7b5-4486-a817-c4078ed331fe",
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
        "095285f6-a7b5-4486-a817-c4078ed331fe",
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
