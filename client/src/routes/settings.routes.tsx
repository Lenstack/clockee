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
import { AuthGuard } from "@/guards/auth-guard";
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

/**
 * Settings routes configuration
 */
export const settingsRoutes: RouteObject = {
  path: "settings",
  element: (
    <AuthGuard>
      <SettingsLayout />
    </AuthGuard>
  ),
  children: [
    { index: true, element: <SettingsPage /> },
    { path: "billing", element: <BillingPage /> },
    { path: "branding", element: <BrandingPage /> },
    { path: "integrations", element: <IntegrationsPage /> },
    { path: "webhooks", element: <WebhooksPage /> },
    { path: "api-keys", element: <ApiKeysPage /> },
    { path: "notifications", element: <NotificationsPage /> },
    { path: "members", element: <MembersPage /> },
  ],
};

export default settingsRoutes;
