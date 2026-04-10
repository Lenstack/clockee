/**
 * App Providers
 * 
 * Phase 8: Root providers wrapper
 * Combines all context providers for the application
 * 
 * TODO: Add error boundary provider
 * TODO: Add analytics provider
 */

import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
// import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ThemeProvider } from "@/components/business/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { CurrentOrgProvider } from "@/contexts/current-org-context";
import { SubscriptionProvider } from "@/contexts/subscription-context";
import { FeatureGateProvider } from "@/contexts/feature-gate-context";

// Create query client instance
// TODO: Add proper configuration for production
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

export interface AppProvidersProps {
  children: ReactNode;
  /** Optional: Force organization ID */
  organizationId?: string;
  /** Optional: Force user ID for feature gates */
  userId?: string;
  /** Whether to enable React Query devtools */
  enableDevtools?: boolean;
}

/**
 * Root providers wrapper
 * 
 * Wraps the app with all necessary providers:
 * - QueryClientProvider (TanStack Query)
 * - ThemeProvider (next-themes)
 * - CurrentOrgProvider (Organization context)
 * - SubscriptionProvider (Subscription context)
 * - FeatureGateProvider (Feature flags)
 * - Toaster (Notifications)
 * 
 * @param props - Provider props
 * @returns Wrapped children
 */
export function AppProviders({
  children,
  organizationId,
  userId,
  enableDevtools = false, // eslint-disable-line @typescript-eslint/no-unused-vars
}: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="clockee-theme">
        <CurrentOrgProvider>
          <SubscriptionProvider organizationId={organizationId}>
            <FeatureGateProvider 
              organizationId={organizationId} 
              userId={userId}
            >
              {children}
              <Toaster />
            </FeatureGateProvider>
          </SubscriptionProvider>
        </CurrentOrgProvider>
        {/* {enableDevtools && <ReactQueryDevtools initialIsOpen={false} />} */}
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export { queryClient };
