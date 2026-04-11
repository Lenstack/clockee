/**
 * useConversations Hook
 *
 * TanStack Query implementation for conversations management
 */

import { useState } from "react";
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import type { Conversation } from "@/types";
import {
  getConversations,
  getConversationById,
  createConversation,
  updateConversation,
  deleteConversation,
  sendMessage,
} from "@/services/conversations.service";
import { toast } from "sonner";

/**
 * Conversations hook return type
 */
export interface UseConversationsReturn {
  /** Array of conversations */
  data: Conversation[];
  /** Currently selected conversation */
  selectedConversation: Conversation | null;
  /** Whether data is being loaded */
  isLoading: boolean;
  /** Error if any */
  error: Error | null;
  /** Select a conversation */
  selectConversation: (id: string) => void;
  /** Deselect current conversation */
  unSelectConversation: () => void;
  /** Refresh conversations list */
  refresh: () => void;
  /** Create new conversation (mutation) */
  create: (data: Partial<Conversation>) => void;
  /** Update conversation (mutation) */
  update: (id: string, data: Partial<Conversation>) => void;
  /** Delete conversation (mutation) */
  remove: (id: string) => void;
  /** Send message in conversation (mutation) */
  send: (conversationId: string, content: string) => void;
  /** Is creating conversation */
  isCreating: boolean;
  /** Is updating conversation */
  isUpdating: boolean;
  /** Is deleting conversation */
  isDeleting: boolean;
  /** Is sending message */
  isSending: boolean;
}

/**
 * Conversations hook
 *
 * Provides conversations list and management functions using TanStack Query
 *
 * @returns Conversations state and methods
 */
export const useConversations = (): UseConversationsReturn => {
  const queryClient = useQueryClient();
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => getConversations(),
    staleTime: 2 * 60 * 1000,
  });

  // Get selected conversation
  const { data: selectedConversation } = useQuery({
    queryKey: ["conversations", selectedConversationId],
    queryFn: () => selectedConversationId ? getConversationById(selectedConversationId) : null,
    enabled: !!selectedConversationId,
    staleTime: 2 * 60 * 1000,
  });

  // Create conversation mutation
  const createMutation = useMutation({
    mutationFn: async (conversationData: Partial<Conversation>) => {
      return await createConversation(conversationData);
    },
    onSuccess: (newConversation) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast.success("Conversation created successfully");
    },
    onError: (err) => {
      const message =
        err instanceof Error ? err.message : "Failed to create conversation";
      toast.error("Failed to create conversation", { description: message });
    },
  });

  // Update conversation mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Conversation> }) => {
      return await updateConversation(id, data);
    },
    onSuccess: (updatedConversation) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      if (selectedConversationId === updatedConversation.id) {
        queryClient.invalidateQueries({ queryKey: ["conversations", selectedConversationId] });
      }
      toast.success("Conversation updated successfully");
    },
    onError: (err) => {
      const message =
        err instanceof Error ? err.message : "Failed to update conversation";
      toast.error("Failed to update conversation", { description: message });
    },
  });

  // Delete conversation mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteConversation(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      if (selectedConversationId) {
        queryClient.removeQueries({ queryKey: ["conversations", selectedConversationId] });
      }
      toast.success("Conversation deleted successfully");
    },
    onError: (err) => {
      const message =
        err instanceof Error ? err.message : "Failed to delete conversation";
      toast.error("Failed to delete conversation", { description: message });
    },
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ conversationId, content }: { conversationId: string; content: string }) => {
      await sendMessage(conversationId, content);
    },
    onSuccess: (_, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["conversations", conversationId] });
    },
    onError: (err) => {
      const message =
        err instanceof Error ? err.message : "Failed to send message";
      toast.error("Failed to send message", { description: message });
    },
  });

  const selectConversation = (id: string) => {
    setSelectedConversationId(id);
  };

  const unSelectConversation = () => {
    setSelectedConversationId(null);
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };

  return {
    data: data || [],
    selectedConversation: selectedConversation || null,
    isLoading,
    error: error as Error | null,
    selectConversation,
    unSelectConversation,
    refresh,
    create: createMutation.mutate,
    update: updateMutation.mutate,
    remove: deleteMutation.mutate,
    send: sendMessageMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isSending: sendMessageMutation.isPending,
  };
};

/**
 * Infinite conversations hook for pagination
 *
 * @param limit - Items per page
 * @param status - Filter by status
 * @returns Paginated conversations data and methods
 */
export const useInfiniteConversations = (
  limit: number = 20,
  status?: string,
): {
  data: { pages: { items: Conversation[] }[] };
  hasNextPage: boolean;
  fetchNextPage: () => void;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  isError: boolean;
} => {
  const { data, isLoading, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["conversations", "infinite", limit, status],
    queryFn: async ({ pageParam = 1 }) => {
      const page = pageParam as number;
      const allConvs = await getConversations(limit * (page + 1), status);
      const newItems = allConvs.slice(page * limit, (page + 1) * limit);
      return { items: newItems };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.items.length === limit ? allPages.length + 1 : undefined;
    },
    staleTime: 2 * 60 * 1000,
  });

  return {
    data: { pages: data?.pages || [] },
    hasNextPage: !!hasNextPage,
    fetchNextPage: fetchNextPage,
    isFetchingNextPage: !!isFetchingNextPage,
    isLoading,
    isError,
  };
};
