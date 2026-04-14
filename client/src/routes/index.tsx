/**
 * Router
 *
 * Assembles all route trees into the application router.
 */

import { createBrowserRouter } from "react-router";
import { publicRoutes } from "@/routes/public.routes";
import { authRoutes } from "@/routes/auth.routes";
import { protectedRoutes } from "@/routes/protected.routes";
import { notFoundRoute } from "@/routes/not-found.routes";

export const router = createBrowserRouter([
  ...publicRoutes,
  authRoutes,
  ...protectedRoutes,
  notFoundRoute,
]);
