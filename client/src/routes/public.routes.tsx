/**
 * Public Routes
 *
 * Routes accessible without authentication.
 * - Home page (landing)
 * - Terms of service (if exists)
 * - Privacy policy (if exists)
 */

import type { RouteObject } from "react-router";
import HomePage from "@/pages/(public)/public/home";

/**
 * Root route - redirects to home by default
 */
const rootRoute: RouteObject = {
  path: "/",
  element: <HomePage />,
};

/**
 * Public routes configuration
 */
export const publicRoutes: RouteObject[] = [
  rootRoute,
  // Uncomment when pages are created:
  // { path: '/terms', element: <TermsPage /> },
  // { path: '/privacy', element: <PrivacyPage /> },
];

export default publicRoutes;
