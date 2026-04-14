/**
 * Settings Routes
 *
 * Nested routes for organization settings.
 * Auth protection inherited from protectedRoutes.
 *
 * Parent:  /settings         (PRIVATE_ROUTES.SETTINGS)
 * Children: billing, branding, etc. (SETTINGS_ROUTES — relative, no leading slash)
 */

import type { RouteObject } from "react-router";
import { SettingsLayout } from "@/layouts/settings-layout";

import { SettingsPage } from "@/pages/(protected)/(settings)/settings/settings";
import { BillingPage } from "@/pages/(protected)/(settings)/settings/billing";
import { BrandingPage } from "@/pages/(protected)/(settings)/settings/branding";
import { WebhooksPage } from "@/pages/(protected)/(settings)/settings/webhooks";
import { ApiKeysPage } from "@/pages/(protected)/(settings)/settings/api-keys";
import { NotificationsPage } from "@/pages/(protected)/(settings)/settings/notifications";
import { MembersPage } from "@/pages/(protected)/(settings)/settings/members";

import { PRIVATE_ROUTES, SETTINGS_ROUTES } from "@/constants/routes";

export const settingsRoutes: RouteObject = {
  path: PRIVATE_ROUTES.SETTINGS,
  element: <SettingsLayout />,
  children: [
    { index: true, element: <SettingsPage /> },
    { path: SETTINGS_ROUTES.BILLING, element: <BillingPage /> },
    { path: SETTINGS_ROUTES.BRANDING, element: <BrandingPage /> },
    { path: SETTINGS_ROUTES.WEBHOOKS, element: <WebhooksPage /> },
    { path: SETTINGS_ROUTES.API_KEYS, element: <ApiKeysPage /> },
    { path: SETTINGS_ROUTES.NOTIFICATIONS, element: <NotificationsPage /> },
    { path: SETTINGS_ROUTES.MEMBERS, element: <MembersPage /> },
  ],
};

export default settingsRoutes;
