/**
 * Routes Index
 *
 * Main router configuration using React Router v6.
 * Composes all route configurations from separate files:
 * - public.routes.tsx - Public routes (home, terms, privacy)
 * - auth.routes.tsx - Auth routes (sign-in, sign-up, etc.)
 * - protected.routes.tsx - Protected routes (dashboard, settings, etc.)
 *
 * Uses createBrowserRouter for:
 * - Better TypeScript support
 * - Built-in error boundaries
 * - Data loading APIs
 * - Easy integration with React Router v6 features
 */

import { createBrowserRouter, type RouteObject } from "react-router";

// Route configurations
import { publicRoutes } from "./public.routes";
import { authRoutes } from "./auth.routes";
import { protectedRoutes } from "./protected.routes";

// 404 Not Found Page
import NotFoundPage from "@/pages/(not-found)/not-found";

/**
 * 404 Not Found route - catches all unmatched routes
 */
const notFoundRoute: RouteObject = {
  path: "*",
  element: <NotFoundPage />,
};

/**
 * Complete route configuration array
 */
export const routes: RouteObject[] = [
  ...publicRoutes,
  authRoutes,
  protectedRoutes,
  notFoundRoute,
];

/**
 * Create browser router instance
 *
 * Using createBrowserRouter for better TypeScript support and
 * built-in error handling capabilities.
 */
export const router = createBrowserRouter([
  ...publicRoutes,
  authRoutes,
  protectedRoutes,
  notFoundRoute,
]);

export default router;

// Export individual route configurations for selective imports
export { publicRoutes } from "./public.routes";
export { authRoutes } from "./auth.routes";
export { protectedRoutes } from "./protected.routes";
export { settingsRoutes } from "./settings.routes";
export { accountRoutes } from "./account.routes";
