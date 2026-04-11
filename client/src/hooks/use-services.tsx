/**
 * useServices Hook
 *
 * Phase 8: Placeholder implementation
 * Provides services list and CRUD operations
 *
 * TODO: Connect to real services API when backend is ready
 */

import { useCallback } from "react";
import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

/**
 * Service data structure
 */
export interface Service {
  id: string;
  name: string;
  description: string;
  category: string;
  duration_minutes: number;
  price: number;
  currency: string;
  is_active: boolean;
  image_url?: string;
  color?: string;
}

/**
 * Services list response
 */
export interface ServicesResponse {
  services: Service[];
  hasMore: boolean;
}

/**
 * Create service request
 */
export interface CreateServiceRequest {
  name: string;
  description: string;
  category: string;
  duration_minutes: number;
  price: number;
  currency: string;
  is_active?: boolean;
  image_url?: string;
  color?: string;
}

/**
 * Hook return type for services
 */
export interface UseServicesReturn {
  /** List of services */
  services: Service[];
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
  /** Create service */
  createService: (data: CreateServiceRequest) => Promise<Service>;
  /** Fetch more services */
  fetchMore: () => void;
  /** Has more pages */
  hasNextPage: boolean;
  /** Is fetching more */
  isFetchingMore: boolean;
}

// Mock services for UI testing
// TODO: Remove when implementing real API
const MOCK_SERVICES: Service[] = [
  {
    id: "svc-1",
    name: "Consultation",
    description: "Initial consultation session",
    category: "Consulting",
    duration_minutes: 30,
    price: 50,
    currency: "USD",
    is_active: true,
    color: "#3B82F6",
  },
  {
    id: "svc-2",
    name: "Follow-up",
    description: "Follow-up session",
    category: "Consulting",
    duration_minutes: 15,
    price: 25,
    currency: "USD",
    is_active: true,
    color: "#10B981",
  },
  {
    id: "svc-3",
    name: "Workshop",
    description: "Group workshop session",
    category: "Training",
    duration_minutes: 120,
    price: 150,
    currency: "USD",
    is_active: true,
    color: "#8B5CF6",
  },
];

/**
 * Infinite services list hook
 *
 * @param organizationId - Organization ID to scope services
 * @param limit - Number of services per page
 * @param search - Search query
 * @returns Services state and pagination
 *
 * TODO: Implement real services fetch
 */
export const useInfiniteGetServices = (
  organizationId: string,
  limit: number = 20,
  search: string = "",
) => {
  // Placeholder: Return mock services
  // TODO: Replace with actual API call
  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["services", organizationId, search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      // TODO: Replace with real API call
      // const api = await createServerApi("private");
      // return await api.scheduling.GetServices({ organizationId, page: pageParam, limit, search });

      // Mock response
      return {
        items: MOCK_SERVICES,
        nextPage: pageParam < 2 ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    enabled: !!organizationId,
  });

  const services = data?.pages.flatMap((page) => page.items) || MOCK_SERVICES;

  return {
    services,
    isLoading,
    error: error as Error | null,
    fetchMore: fetchNextPage,
    hasNextPage: !!hasNextPage,
    isFetchingMore: isFetchingNextPage,
  };
};

/**
 * Services hook with CRUD operations
 *
 * @param organizationId - Organization ID to scope services
 * @param limit - Number of services per page
 * @returns Services state and CRUD actions
 *
 * TODO: Implement real CRUD operations
 */
export const useServices = (
  organizationId?: string,
  limit: number = 20,
): UseServicesReturn => {
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["services", organizationId],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      // TODO: Replace with real API call
      return {
        services: MOCK_SERVICES,
        nextPage: pageParam < 2 ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    enabled: !!organizationId,
  });

  const services =
    data?.pages.flatMap((page) => page.services) || MOCK_SERVICES;

  const createService = useCallback(
    async (data: CreateServiceRequest): Promise<Service> => {
      // TODO: Replace with real API call
      // const api = await createServerApi("private");
      // const response = await api.scheduling.CreateService({ ...data, organizationId });

      // Mock response
      const newService: Service = {
        ...data,
        id: `svc-${Date.now()}`,
        is_active: data.is_active ?? true,
      };

      // Optimistic update
      queryClient.setQueryData(["services", organizationId], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page: any, i: number) =>
            i === 0
              ? { ...page, services: [newService, ...page.services] }
              : page,
          ),
        };
      });

      return newService;
    },
    [organizationId, queryClient],
  );

  return {
    services,
    isLoading,
    error: error as Error | null,
    createService,
    fetchMore: fetchNextPage,
    hasNextPage: !!hasNextPage,
    isFetchingMore: isFetchingNextPage,
  };
};
