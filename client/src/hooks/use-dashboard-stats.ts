/**
 * useDashboardStats Hook
 *
 * TanStack Query implementation for dashboard statistics
 */

import { useQuery } from "@tanstack/react-query";
import type {
  DashboardStats,
  ActivityItem,
  Customer,
  ScheduleSlot,
  Service,
} from "@/types";
import {
  getDashboardStats,
  getRecentActivity,
  getServices,
  getScheduleSlots,
  getCustomers,
} from "@/services/dashboard.service";

/**
 * Dashboard stats hook return type
 */
export interface UseDashboardStatsReturn {
  /** Dashboard statistics */
  stats: DashboardStats | null;
  /** Whether stats are being loaded */
  isLoading: boolean;
  /** Error if any */
  error: Error | null;
  /** Refresh stats */
  refresh: () => void;
}

/**
 * Dashboard stats hook
 *
 * Provides dashboard statistics
 *
 * @param dateRange - Date range for stats (e.g., '7d', '30d')
 * @returns Dashboard stats state and methods
 */
export const useDashboardStats = (
  dateRange?: string,
): UseDashboardStatsReturn => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard", "stats", dateRange],
    queryFn: () => getDashboardStats(dateRange),
    staleTime: 1 * 60 * 1000,
    refetchInterval: 60000,
  });

  return {
    stats: data || null,
    isLoading,
    error: error as Error | null,
    refresh: () => refetch(),
  };
};

/**
 * Dashboard activity hook
 *
 * Provides recent activity feed
 *
 * @param limit - Maximum items to load
 * @returns Activity state and methods
 */
export const useDashboardActivity = (limit: number = 5) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard", "activity", limit],
    queryFn: () => getRecentActivity(limit),
    staleTime: 2 * 60 * 1000,
    refetchInterval: 30000,
  });

  return {
    activity: data || [],
    isLoading,
    error: error as Error | null,
    refresh: () => refetch(),
  };
};

/**
 * Services hook
 *
 * Provides services list
 *
 * @returns Services state and methods
 */
export const useServices = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["services"],
    queryFn: () => getServices(),
    staleTime: 5 * 60 * 1000,
  });

  return {
    services: data || [],
    isLoading,
    error: error as Error | null,
    refresh: () => refetch(),
  };
};

/**
 * Scheduling hook
 *
 * Provides schedule slots
 *
 * @param date - Date to check (ISO string)
 * @param serviceId - Optional service filter
 * @returns Schedule state and methods
 */
export const useScheduling = (date?: string, serviceId?: string) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["schedule", "slots", date, serviceId],
    queryFn: () => getScheduleSlots(date, serviceId),
    enabled: !!date,
    staleTime: 5 * 60 * 1000,
  });

  return {
    slots: data || [],
    isLoading,
    error: error as Error | null,
    refresh: () => refetch(),
  };
};

/**
 * Customers hook
 *
 * Provides customers list
 *
 * @param limit - Maximum customers to load
 * @returns Customers state and methods
 */
export const useCustomers = (limit?: number) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["customers", limit],
    queryFn: () => getCustomers(limit),
    staleTime: 5 * 60 * 1000,
  });

  return {
    customers: data || [],
    isLoading,
    error: error as Error | null,
    refresh: () => refetch(),
  };
};

/**
 * Payments hook
 *
 * Provides payment/transaction data placeholder
 */
export const usePayments = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["payments"],
    queryFn: async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return [];
    },
    staleTime: 5 * 60 * 1000,
  });

  return {
    data: data || [],
    isLoading,
    error: error as Error | null,
    refresh: () => refetch(),
  };
};
