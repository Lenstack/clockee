/**
 * Account Routes
 *
 * Nested routes for user account settings.
 * Wrapped with AccountLayout for profile navigation.
 *
 * Tabs:
 * - Profile (default)
 * - Security
 * - Preferences
 * - Notifications
 */

import { Navigate, type RouteObject } from "react-router";
import { AuthGuard } from "@/guards/auth-guard";
import { AccountLayout } from "@/layouts/account-layout";

// Account Pages
import { AccountProfilePage } from "@/pages/(protected)/(account)/account/profile";
import { AccountSecurityPage } from "@/pages/(protected)/(account)/account/security";
import { AccountPreferencesPage } from "@/pages/(protected)/(account)/account/preferences";
import { AccountNotificationsPage } from "@/pages/(protected)/(account)/account/notifications";

/**
 * Account routes configuration
 */
export const accountRoutes: RouteObject = {
  path: "account",
  element: (
    <AuthGuard>
      <AccountLayout />
    </AuthGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/account/profile" replace /> },
    { path: "profile", element: <AccountProfilePage /> },
    { path: "security", element: <AccountSecurityPage /> },
    { path: "preferences", element: <AccountPreferencesPage /> },
    { path: "notifications", element: <AccountNotificationsPage /> },
  ],
};

export default accountRoutes;
