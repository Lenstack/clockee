/**
 * Conversations Hooks
 *
 * Data fetching and mutations for conversations.
 * All queries are org-scoped to prevent cross-org data leaks.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { createServerApi } from "@/lib/api-client";
import { useCurrentOrgId } from "@/contexts/current-org-context";
import { queryKeys } from "@/providers/query-provider";

/**
 * Infinite conversations list with pagination
 */
export const useInfiniteGetConversations = (
  limit: number = 20,
  filters?: {
    status?: string;
    channel?: string;
    agent_id?: string;
    customer_id?: string;
    assigned_to?: string;
  },
) => {
  const orgId = useCurrentOrgId();

  return useInfiniteQuery({
    queryKey: queryKeys.conversations.scoped(orgId),
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.messaging.GetConversations({
        page: pageParam,
        limit,
        ...filters,
      });

      return {
        items: response.conversations,
        nextPage:
          response.conversations.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    enabled: !!orgId,
  });
};

/**
 * Get single conversation by ID
 */
export const useGetConversation = (conversationId: string) => {
  const orgId = useCurrentOrgId();

  return useQuery({
    queryKey: queryKeys.conversations.detail(orgId, conversationId),
    queryFn: async () => {
      const api = await createServerApi("private");
      const response = await api.messaging.GetConversation(conversationId, {
        ConversationID: conversationId,
      });
      return response.conversation;
    },
    enabled: !!orgId && !!conversationId,
  });
};

/**
 * Update conversation
 */
export const useUpdateConversation = (conversationId: string) => {
  const queryClient = useQueryClient();
  const orgId = useCurrentOrgId();

  return useMutation({
    mutationFn: async ({
      status,
      escalated,
      assigned_to,
    }: {
      status?: string;
      escalated?: boolean;
      assigned_to?: string;
    }) => {
      const api = await createServerApi("private");

      return api.messaging.UpdateConversation(conversationId, {
        status,
        escalated,
        assigned_to,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.scoped(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.detail(orgId, conversationId),
      });
    },
  });
};

/**
 * Get messages for a conversation
 */
export const useGetMessages = (conversationId: string, limit: number = 50) => {
  const orgId = useCurrentOrgId();

  return useQuery({
    queryKey: [orgId, "conversations", conversationId, "messages"],
    queryFn: async () => {
      const api = await createServerApi("private");
      const response = await api.messaging.GetMessages({
        ConversationID: conversationId,
      });
      return response.messages;
    },
    enabled: !!orgId && !!conversationId,
  });
};

/**
 * Create new conversation
 * TODO: Update with actual CreateConversation endpoint when available
 */
export const useCreateConversation = () => {
  const queryClient = useQueryClient();
  const orgId = useCurrentOrgId();

  return useMutation({
    mutationFn: async ({ contactId }: { contactId: string }) => {
      const api = await createServerApi("private");
      // TODO: Replace with actual CreateConversation endpoint
      // For now, this is a placeholder to unblock the UI
      console.warn(
        "CreateConversation is not yet implemented - using placeholder",
      );
      return { id: `temp-conv-${contactId}`, customer_id: contactId };
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.scoped(orgId),
      });
    },
  });
};

/**
 * Send message in conversation
 */
export const useSendMessage = (conversationId: string) => {
  const queryClient = useQueryClient();
  const orgId = useCurrentOrgId();

  return useMutation({
    mutationFn: async ({
      content,
      sender_type,
      role,
    }: {
      content: string;
      sender_type: string;
      role: string;
    }) => {
      const api = await createServerApi("private");
      // TODO: Implement CreateMessage when available
      return api.messaging.GetMessages({ ConversationID: conversationId });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [orgId, "conversations", conversationId, "messages"],
      });
    },
  });
};
