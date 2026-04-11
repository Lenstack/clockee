/**
 * useAgents Hook
 *
 * TanStack Query implementation for agents management
 */

import { useState } from "react";
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import type { Agent } from "@/types";
import {
  getAgents,
  getAgentById,
  createAgent,
  updateAgent,
  deleteAgent,
} from "@/services/agents.service";
import { toast } from "sonner";

/**
 * Agents hook return type
 */
export interface UseAgentsReturn {
  /** Array of agents */
  data: Agent[];
  /** Whether data is being loaded */
  isLoading: boolean;
  /** Error if any */
  error: Error | null;
  /** Get single agent by ID (query) */
  getAgentQuery: (id: string) => { data?: Agent; isLoading: boolean };
  /** Create new agent (mutation) */
  createAgent: (data: Partial<Agent>) => void;
  /** Update agent (mutation) */
  updateAgent: (id: string, data: Partial<Agent>) => void;
  /** Delete agent (mutation) */
  removeAgent: (id: string) => void;
  /** Search query */
  searchQuery: string;
  /** Update search query */
  setSearchQuery: (query: string) => void;
  /** Is creating agent */
  isCreating: boolean;
  /** Is updating agent */
  isUpdating: boolean;
  /** Is deleting agent */
  isDeleting: boolean;
}

/**
 * Agents hook
 *
 * Provides agents list and management functions using TanStack Query
 *
 * @returns Agents state and methods
 */
export const useAgents = (): UseAgentsReturn => {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["agents", searchQuery],
    queryFn: () => getAgents(undefined, searchQuery || undefined),
    staleTime: 5 * 60 * 1000,
  });

  // Create agent mutation
  const createMutation = useMutation({
    mutationFn: async (agentData: Partial<Agent>) => {
      return await createAgent({
        name: agentData.name,
        description: agentData.description,
        type: agentData.type,
      });
    },
    onSuccess: (newAgent) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      toast.success("Agent created successfully");
    },
    onError: (err) => {
      const message =
        err instanceof Error ? err.message : "Failed to create agent";
      toast.error("Failed to create agent", { description: message });
    },
  });

  // Update agent mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Agent> }) => {
      return await updateAgent(id, data);
    },
    onSuccess: (updatedAgent) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      toast.success("Agent updated successfully");
    },
    onError: (err) => {
      const message =
        err instanceof Error ? err.message : "Failed to update agent";
      toast.error("Failed to update agent", { description: message });
    },
  });

  // Delete agent mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteAgent(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents"] });
      toast.success("Agent deleted successfully");
    },
    onError: (err) => {
      const message =
        err instanceof Error ? err.message : "Failed to delete agent";
      toast.error("Failed to delete agent", { description: message });
    },
  });

  // Get single agent query factory (must be called within component)
  const getAgentQuery = (id: string) => {
    const { data, isLoading } = useQuery({
      queryKey: ["agents", id],
      queryFn: () => getAgentById(id),
      enabled: !!id,
      staleTime: 5 * 60 * 1000,
    });
    return { data, isLoading };
  };

  return {
    data: data || [],
    isLoading,
    error: error as Error | null,
    getAgentQuery,
    createAgent: createMutation.mutate,
    updateAgent: updateMutation.mutate,
    removeAgent: deleteMutation.mutate,
    searchQuery,
    setSearchQuery,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
};

/**
 * Infinite agents hook for pagination
 *
 * @param limit - Items per page
 * @param search - Search query
 * @returns Paginated agents data and methods
 */
export const useInfiniteAgents = (
  limit: number = 20,
  search?: string,
): {
  data: { pages: { items: Agent[] }[] };
  hasNextPage: boolean;
  fetchNextPage: () => void;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  isError: boolean;
} => {
  const { data, isLoading, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["agents", "infinite", limit, search],
    queryFn: async ({ pageParam = 1 }) => {
      const page = pageParam as number;
      const allAgents = await getAgents(limit * (page + 1), search);
      const newItems = allAgents.slice(page * limit, (page + 1) * limit);
      return { items: newItems };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.items.length === limit ? allPages.length + 1 : undefined;
    },
    staleTime: 5 * 60 * 1000,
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
