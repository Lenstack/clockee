/**
 * Public Routes
 *
 * Routes accessible without authentication.
 */

import type { RouteObject } from "react-router";
import { HomePage } from "@/pages/(public)/public/home";

export const publicRoutes: RouteObject[] = [
  { path: "/", element: <HomePage /> },
  // { path: "/terms",   element: <TermsPage /> },
  // { path: "/privacy", element: <PrivacyPage /> },
];
