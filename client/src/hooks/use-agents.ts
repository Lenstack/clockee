/**
 * useAgents Hook
 *
 * Phase 3: Placeholder implementation
 * Returns mock agents data for UI testing
 *
 * TODO: Replace with real API integration using TanStack Query
 */

import { useCallback, useEffect, useState } from "react";
import type { Agent } from "@/types";
import {
  getAgents,
  getAgentById,
  createAgent,
  updateAgent,
  deleteAgent,
} from "@/services/agents.service";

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
  /** Refresh agents list */
  refresh: () => Promise<void>;
  /** Get single agent by ID */
  getAgent: (id: string) => Promise<Agent | undefined>;
  /** Create new agent */
  create: (data: Partial<Agent>) => Promise<Agent>;
  /** Update agent */
  update: (id: string, data: Partial<Agent>) => Promise<Agent>;
  /** Delete agent */
  remove: (id: string) => Promise<void>;
  /** Search query */
  searchQuery: string;
  /** Update search query */
  setSearchQuery: (query: string) => void;
}

/**
 * Agents hook
 *
 * Provides agents list and management functions
 *
 * @returns Agents state and methods
 *
 * TODO: Implement real data fetching
 * TODO: Add caching and refetch logic
 */
export const useAgents = (): UseAgentsReturn => {
  const [data, setData] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const loadAgents = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // TODO: Replace with real data fetching
      const agents = await getAgents(undefined, searchQuery || undefined);
      setData(agents);
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Failed to load agents");
      setError(error);
      console.error("[useAgents] Error loading agents:", error);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  const refresh = useCallback(async () => {
    await loadAgents();
  }, [loadAgents]);

  const getAgent = useCallback(
    async (id: string): Promise<Agent | undefined> => {
      try {
        return await getAgentById(id);
      } catch (err) {
        console.error("[useAgents] Error getting agent:", err);
        return undefined;
      }
    },
    [],
  );

  const create = useCallback(
    async (agentData: Partial<Agent>): Promise<Agent> => {
      try {
        const newAgent = await createAgent({
          name: agentData.name,
          description: agentData.description,
          type: agentData.type,
        });
        setData((prev) => [...prev, newAgent]);
        return newAgent;
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error("Failed to create agent");
        throw error;
      }
    },
    [],
  );

  const update = useCallback(
    async (id: string, agentData: Partial<Agent>): Promise<Agent> => {
      try {
        const updatedAgent = await updateAgent(id, agentData);
        setData((prev) => prev.map((a) => (a.id === id ? updatedAgent : a)));
        return updatedAgent;
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error("Failed to update agent");
        throw error;
      }
    },
    [],
  );

  const remove = useCallback(async (id: string): Promise<void> => {
    try {
      await deleteAgent(id);
      setData((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Failed to delete agent");
      throw error;
    }
  }, []);

  return {
    data,
    isLoading,
    error,
    refresh,
    getAgent,
    create,
    update,
    remove,
    searchQuery,
    setSearchQuery,
  };
};

/**
 * Infinite agents hook for pagination
 *
 * @param limit - Items per page
 * @param search - Search query
 * @returns Paginated agents data and methods
 *
 * TODO: Implement proper cursor-based pagination
 */
export const useInfiniteAgents = (
  limit: number = 20,
  search?: string,
): {
  data: { pages: { items: Agent[] }[] };
  hasNextPage: boolean;
  fetchNextPage: () => Promise<void>;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  isError: boolean;
} => {
  const [pages, setPages] = useState<{ items: Agent[] }[]>([]);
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
        const allAgents = await getAgents(limit * (page + 1), search);
        const newItems = allAgents.slice(page * limit, (page + 1) * limit);

        if (page === 0) {
          setPages([{ items: newItems }]);
          setHasMore(allAgents.length >= limit);
        } else {
          setPages((prev) => [...prev, { items: newItems }]);
          setHasMore(allAgents.length > (page + 1) * limit);
        }
      } catch (err) {
        console.error("[useInfiniteAgents] Error fetching page:", err);
        setIsError(true);
      } finally {
        setIsLoading(false);
        setIsFetchingNextPage(false);
      }
    },
    [limit, search],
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
