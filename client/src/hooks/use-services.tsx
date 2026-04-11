/**
 * useServices Hook
 *
 * TanStack Query implementation for services management
 */

import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { toast } from "sonner";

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
  /** Create service (mutation) */
  createService: (data: CreateServiceRequest) => void;
  /** Fetch more services */
  fetchMore: () => void;
  /** Has more pages */
  hasNextPage: boolean;
  /** Is fetching more */
  isFetchingMore: boolean;
  /** Is creating service */
  isCreating: boolean;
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
 */
export const useInfiniteGetServices = (
  organizationId: string,
  limit: number = 20,
  search: string = "",
) => {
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
      const page = pageParam as number;
      return {
        items: MOCK_SERVICES,
        nextPage: page < 2 ? page + 1 : undefined,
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
    isFetchingMore: !!isFetchingNextPage,
  };
};

/**
 * Services hook with CRUD operations
 *
 * @param organizationId - Organization ID to scope services
 * @param limit - Number of services per page
 * @returns Services state and CRUD actions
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

  const services = data?.pages.flatMap((page) => page.services) || MOCK_SERVICES;

  // Create service mutation
  const createMutation = useMutation({
    mutationFn: async (data: CreateServiceRequest) => {
      // TODO: Replace with real API call
      const newService: Service = {
        ...data,
        id: `svc-${Date.now()}`,
        is_active: data.is_active ?? true,
      };
      return newService;
    },
    onSuccess: (newService) => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      toast.success("Service created successfully");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to create service";
      toast.error("Failed to create service", { description: message });
    },
  });

  return {
    services,
    isLoading,
    error: error as Error | null,
    createService: createMutation.mutate,
    fetchMore: fetchNextPage,
    hasNextPage: !!hasNextPage,
    isFetchingMore: !!isFetchingNextPage,
    isCreating: createMutation.isPending,
  };
};
