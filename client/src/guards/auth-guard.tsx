/**
 * Auth Guard
 *
 * Does one thing: protect route trees based on authentication state.
 *
 * Reads from nanostores atoms via @nanostores/react.
 * Holds rendering (returns null) while /me is in-flight — no redirect flash.
 *
 * Usage:
 *   authGuard.protect(routes)  → unauthenticated users → /auth/sign-in
 *   authGuard.redirect(routes) → authenticated users   → /dashboard
 */

import { useStore } from "@nanostores/react";
import { Navigate, Outlet, type RouteObject } from "react-router";
import { $isAuthenticated, $isLoading } from "@/stores/auth.store";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";

// ---------------------------------------------------------------------------
// Guard components
// ---------------------------------------------------------------------------

function RequireAuth() {
  const isAuthenticated = useStore($isAuthenticated);
  const isLoading = useStore($isLoading);

  if (isLoading) return null; // hold — session not yet resolved

  if (!isAuthenticated) {
    return (
      <Navigate
        to={PUBLIC_ROUTES.SIGN_IN}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}

function RequireGuest() {
  const isAuthenticated = useStore($isAuthenticated);
  const isLoading = useStore($isLoading);

  if (isLoading) return null; // hold — session not yet resolved

  if (isAuthenticated) {
    return <Navigate to={PRIVATE_ROUTES.DASHBOARD} replace />;
  }

  return <Outlet />;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Singleton
// ---------------------------------------------------------------------------

export const authGuard = createAuthGuard({
  AuthComponent: RequireAuth,
  GuestComponent: RequireGuest,
});
