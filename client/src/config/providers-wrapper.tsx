/**
 * App Providers with Auth Initialization
 * 
 * Wraps app providers with auth state initialization.
 * Validates token on app load and refreshes user data.
 */

import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { authToken, currentUser, authStore } from '@/stores/auth.store';
import { ErrorBoundary } from '@/providers/error-boundary';
import { ThemeProvider } from '@/components/business/theme-provider';

// Create query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

interface AppProvidersProps {
  children: React.ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const [isAuthInitialized, setIsAuthInitialized] = useState(false);

  // Initialize auth state on app load
  useEffect(() => {
    async function initializeAuth() {
      const token = authToken.get();
      
      if (!token) {
        setIsAuthInitialized(true);
        return;
      }

      try {
        // Validate token and fetch user
        await authStore.validateToken();
      } catch (error) {
        console.error('Auth initialization failed:', error);
        authStore.clear();
      } finally {
        setIsAuthInitialized(true);
      }
    }

    initializeAuth();
  }, []);

  // Show loading while auth initializes
  if (!isAuthInitialized) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-primary" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="system" storageKey="clockee-theme">
          {children}
          <Toaster position="bottom-right" richColors />
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default AppProviders;
