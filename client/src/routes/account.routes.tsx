/**
 * Account Routes
 *
 * Nested routes for user account settings.
 * Auth protection inherited from protectedRoutes.
 *
 * Parent:  /account          (PRIVATE_ROUTES.ACCOUNT)
 * Children: profile, security, etc. (ACCOUNT_ROUTES — relative, no leading slash)
 */

import { Navigate, type RouteObject } from "react-router";
import { AccountLayout } from "@/layouts/account-layout";

import { AccountProfilePage } from "@/pages/(protected)/(account)/account/profile";
import { AccountSecurityPage } from "@/pages/(protected)/(account)/account/security";
import { AccountPreferencesPage } from "@/pages/(protected)/(account)/account/preferences";
import { AccountNotificationsPage } from "@/pages/(protected)/(account)/account/notifications";

import { PRIVATE_ROUTES, ACCOUNT_ROUTES } from "@/constants/routes";

export const accountRoutes: RouteObject = {
  path: PRIVATE_ROUTES.ACCOUNT,
  element: <AccountLayout />,
  children: [
    {
      index: true,
      element: (
        <Navigate
          to={`${PRIVATE_ROUTES.ACCOUNT}/${ACCOUNT_ROUTES.PROFILE}`}
          replace
        />
      ),
    },
    { path: ACCOUNT_ROUTES.PROFILE, element: <AccountProfilePage /> },
    { path: ACCOUNT_ROUTES.SECURITY, element: <AccountSecurityPage /> },
    { path: ACCOUNT_ROUTES.PREFERENCES, element: <AccountPreferencesPage /> },
    {
      path: ACCOUNT_ROUTES.NOTIFICATIONS,
      element: <AccountNotificationsPage />,
    },
  ],
};
