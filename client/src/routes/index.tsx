/**
 * Router
 *
 * Assembles all route trees into the application router.
 */

import { createBrowserRouter } from "react-router";
import { publicRoutes } from "@/routes/public.routes";
import { authRoutes } from "@/routes/auth.routes";
import { protectedRoutes } from "@/routes/protected.routes";

export const router = createBrowserRouter([
  ...publicRoutes,
  authRoutes,
  ...protectedRoutes,
]);
