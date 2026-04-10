/**
 * App Component
 *
 * Main application component with providers and router.
 */

import { RouterProvider } from "react-router";
import { AppProviders } from "@/config/providers-wrapper";
import { router } from "@/routes";

/**
 * Root App component
 *
 * Wraps the application with all necessary providers:
 * - ErrorBoundary
 * - QueryClient (TanStack Query)
 * - ThemeProvider
 * - Auth initialization
 */
function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}

export default App;
