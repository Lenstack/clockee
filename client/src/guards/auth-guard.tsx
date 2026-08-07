/**
 * Auth Guard
 *
 * Does one thing: protect route trees based on authentication state.
 *
 * Usage:
 *   authGuard.protect(routes)  → unauthenticated users → /auth/sign-in
 *   authGuard.redirect(routes) → authenticated users   → /dashboard
 */

import type { RouteObject } from "react-router";
import { RequireAuth, RequireGuest } from "@/guards/auth-guard.components";

function createAuthGuard(options: {
  AuthComponent: React.ComponentType;
  GuestComponent: React.ComponentType;
}) {
  const { AuthComponent, GuestComponent } = options;

  return {
    /**
     * Wraps routes so only authenticated users can access them.
     * Unauthenticated users are redirected to sign-in.
     */
    protect(routes: RouteObject[]): RouteObject[] {
      return [{ element: <AuthComponent />, children: routes }];
    },

    /**
     * Wraps routes so only unauthenticated users can access them.
     * Authenticated users are redirected to the dashboard.
     */
    redirect(routes: RouteObject[]): RouteObject[] {
      return [{ element: <GuestComponent />, children: routes }];
    },
  };
}

export const authGuard = createAuthGuard({
  AuthComponent: RequireAuth,
  GuestComponent: RequireGuest,
});
