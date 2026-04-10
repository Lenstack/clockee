/**
 * App Providers
 * 
 * Composes all application providers in the correct order.
 * Use this to wrap your entire application.
 * 
 * Usage:
 *   <AppProviders>
 *     <YourApp />
 *   </AppProviders>
 */

import { type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './query-provider';
import { ErrorBoundary } from './error-boundary';
import { CurrentOrgProvider } from '@/contexts/current-org-context';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';

/**
 * App Providers Props
 */
interface AppProvidersProps {
  children: ReactNode;
}

/**
 * App Providers Component
 * 
 * Wraps the app with all necessary providers:
 * 1. ErrorBoundary - Catches React errors
 * 2. QueryClientProvider - React Query for data fetching
 * 3. ThemeProvider - Dark/light mode
 * 4. CurrentOrgProvider - Organization context
 * 5. Toaster - Notification system
 * 
 * Note: SubscriptionProvider and FeatureGateProvider are NOT included here
 * because they require organizationId as a prop. Add them in your layout
 * after the organization is loaded.
 * 
 * Example in app.tsx:
 *   <AppProviders>
 *     <Routes>
 *       <Route element={<AuthGuard />}>
 *         <Route path=":organization" element={
 *           <SubscriptionProvider organizationId={orgId}>
 *             <FeatureGateProvider>
 *               <Outlet />
 *             </FeatureGateProvider>
 *           </SubscriptionProvider>
 *         }>
 *           ...
 *         </Route>
 *       </Route>
 *     </Routes>
 *     <Toaster />
 *   </AppProviders>
 */
export const AppProviders = ({ children }: AppProvidersProps) => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="dark" storageKey="clockee-theme">
          <CurrentOrgProvider queryClient={queryClient}>
            {children}
          </CurrentOrgProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export { queryClient };
