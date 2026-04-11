/**
 * useConversations Hook
 *
 * Phase 3: Placeholder implementation
 * Returns mock conversations data for UI testing
 *
 * TODO: Replace with real API integration using TanStack Query
 */

import { useCallback, useEffect, useState } from "react";
import type { Conversation } from "@/types";
import {
  getConversations,
  getConversationById,
  createConversation,
  updateConversation,
  deleteConversation,
  sendMessage,
} from "@/services/conversations.service";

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
  selectConversation: (id: string) => Promise<void>;
  /** Deselect current conversation */
  unSelectConversation: () => void;
  /** Refresh conversations list */
  refresh: () => Promise<void>;
  /** Create new conversation */
  create: (data: Partial<Conversation>) => Promise<Conversation>;
  /** Update conversation */
  update: (id: string, data: Partial<Conversation>) => Promise<Conversation>;
  /** Delete conversation */
  remove: (id: string) => Promise<void>;
  /** Send message in conversation */
  send: (conversationId: string, content: string) => Promise<void>;
}

/**
 * Conversations hook
 *
 * Provides conversations list and management functions
 *
 * @returns Conversations state and methods
 *
 * TODO: Implement real data fetching
 * TODO: Add caching and refetch logic
 */
export const useConversations = (): UseConversationsReturn => {
  const [data, setData] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadConversations = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // TODO: Replace with real data fetching
      const conversations = await getConversations();
      setData(conversations);
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Failed to load conversations");
      setError(error);
      console.error("[useConversations] Error loading conversations:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const selectConversation = useCallback(async (id: string) => {
    setError(null);

    try {
      // TODO: Replace with real data fetching
      const conversation = await getConversationById(id);
      if (conversation) {
        setSelectedConversation(conversation);
      }
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Failed to load conversation");
      setError(error);
      console.error("[useConversations] Error selecting conversation:", error);
    }
  }, []);

  const unSelectConversation = useCallback(() => {
    setSelectedConversation(null);
  }, []);

  const refresh = useCallback(async () => {
    await loadConversations();
  }, [loadConversations]);

  const create = useCallback(
    async (conversationData: Partial<Conversation>): Promise<Conversation> => {
      try {
        const newConversation = await createConversation(conversationData);
        setData((prev) => [...prev, newConversation]);
        return newConversation;
      } catch (err) {
        const error =
          err instanceof Error
            ? err
            : new Error("Failed to create conversation");
        throw error;
      }
    },
    [],
  );

  const update = useCallback(
    async (
      id: string,
      conversationData: Partial<Conversation>,
    ): Promise<Conversation> => {
      try {
        const updatedConversation = await updateConversation(
          id,
          conversationData,
        );
        setData((prev) =>
          prev.map((c) => (c.id === id ? updatedConversation : c)),
        );
        if (selectedConversation?.id === id) {
          setSelectedConversation(updatedConversation);
        }
        return updatedConversation;
      } catch (err) {
        const error =
          err instanceof Error
            ? err
            : new Error("Failed to update conversation");
        throw error;
      }
    },
    [selectedConversation],
  );

  const remove = useCallback(
    async (id: string): Promise<void> => {
      try {
        await deleteConversation(id);
        setData((prev) => prev.filter((c) => c.id !== id));
        if (selectedConversation?.id === id) {
          setSelectedConversation(null);
        }
      } catch (err) {
        const error =
          err instanceof Error
            ? err
            : new Error("Failed to delete conversation");
        throw error;
      }
    },
    [selectedConversation],
  );

  const send = useCallback(
    async (conversationId: string, content: string): Promise<void> => {
      try {
        await sendMessage(conversationId, content);

        // Update local state with new message
        const newMessage = {
          id: `msg-${Date.now()}`,
          content,
          role: "assistant" as const,
          createdAt: new Date().toISOString(),
        };

        setData((prev) =>
          prev.map((c) => {
            if (c.id === conversationId) {
              return {
                ...c,
                messages: [...(c.messages || []), newMessage],
                lastMessage: content,
                lastMessageAt: new Date().toISOString(),
              };
            }
            return c;
          }),
        );

        if (selectedConversation?.id === conversationId) {
          setSelectedConversation((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              messages: [...(prev.messages || []), newMessage],
              lastMessage: content,
              lastMessageAt: new Date().toISOString(),
            };
          });
        }
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error("Failed to send message");
        throw error;
      }
    },
    [selectedConversation],
  );

  return {
    data,
    selectedConversation,
    isLoading,
    error,
    selectConversation,
    unSelectConversation,
    refresh,
    create,
    update,
    remove,
    send,
  };
};

/**
 * Infinite conversations hook for pagination
 *
 * @param limit - Items per page
 * @param status - Filter by status
 * @returns Paginated conversations data and methods
 *
 * TODO: Implement proper cursor-based pagination
 */
export const useInfiniteConversations = (
  limit: number = 20,
  status?: string,
): {
  data: { pages: { items: Conversation[] }[] };
  hasNextPage: boolean;
  fetchNextPage: () => Promise<void>;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  isError: boolean;
} => {
  const [pages, setPages] = useState<{ items: Conversation[] }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);
  const [isError, setIsError] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const fetchPage = useCallback(
    async (page: number) => {
      setIsFetchingNextPage(true);
      setIsError(false);

      try {
        // TODO: Replace with real pagination
        const allConvs = await getConversations(limit * (page + 1), status);
        const newItems = allConvs.slice(page * limit, (page + 1) * limit);

        if (page === 0) {
          setPages([{ items: newItems }]);
          setHasMore(allConvs.length >= limit);
        } else {
          setPages((prev) => [...prev, { items: newItems }]);
          setHasMore(allConvs.length > (page + 1) * limit);
        }
      } catch (err) {
        console.error("[useInfiniteConversations] Error fetching page:", err);
        setIsError(true);
      } finally {
        setIsLoading(false);
        setIsFetchingNextPage(false);
      }
    },
    [limit, status],
  );

  useEffect(() => {
    if (pages.length === 0 && !isLoading) {
      fetchPage(0);
    }
  }, [fetchPage, pages.length, isLoading]);

  const fetchNextPage = useCallback(async () => {
    if (!isFetchingNextPage && hasMore) {
      await fetchPage(pages.length);
    }
  }, [fetchPage, pages.length, isFetchingNextPage, hasMore]);

  return {
    data: { pages },
    hasNextPage: hasMore,
    fetchNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  };
};
