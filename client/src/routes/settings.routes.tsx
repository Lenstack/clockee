/**
 * Settings Routes
 *
 * Nested routes for organization settings.
 * Wrapped with SettingsLayout for tab navigation.
 *
 * Tabs:
 * - General (default)
 * - Billing
 * - Branding
 * - Integrations
 * - Webhooks
 * - API Keys
 * - Notifications
 * - Members
 */

import type { RouteObject } from "react-router";
import { SettingsLayout } from "@/layouts/settings-layout";

// Settings Pages
import { SettingsPage } from "@/pages/(protected)/(settings)/settings/settings";
import { BillingPage } from "@/pages/(protected)/(settings)/settings/billing";
import { BrandingPage } from "@/pages/(protected)/(settings)/settings/branding";
import { IntegrationsPage } from "@/pages/(protected)/(settings)/settings/integrations";
import { WebhooksPage } from "@/pages/(protected)/(settings)/settings/webhooks";
import { ApiKeysPage } from "@/pages/(protected)/(settings)/settings/api-keys";
import { NotificationsPage } from "@/pages/(protected)/(settings)/settings/notifications";
import { MembersPage } from "@/pages/(protected)/(settings)/settings/members";
import { PRIVATE_ROUTES } from "@/constants/routes";

/**
 * Settings routes configuration
 */
export const settingsRoutes: RouteObject = {
  path: PRIVATE_ROUTES.SETTINGS,
  element: <SettingsLayout />,
  children: [
    { index: true, element: <SettingsPage /> },
    { path: PRIVATE_ROUTES.BILLING, element: <BillingPage /> },
    { path: PRIVATE_ROUTES.BRANDING, element: <BrandingPage /> },
    { path: PRIVATE_ROUTES.INTEGRATIONS, element: <IntegrationsPage /> },
    { path: PRIVATE_ROUTES.WEBHOOKS, element: <WebhooksPage /> },
    { path: PRIVATE_ROUTES.API_KEYS, element: <ApiKeysPage /> },
    { path: PRIVATE_ROUTES.NOTIFICATIONS, element: <NotificationsPage /> },
    { path: PRIVATE_ROUTES.MEMBERS, element: <MembersPage /> },
  ],
};

export default settingsRoutes;
