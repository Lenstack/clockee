/**
 * Settings Layout
 *
 * Settings page layout with tab navigation.
 * Phase 1: Placeholder implementation - tab structure present, mock tabs
 *
 * TODO: Connect to real org context and providers in Phase 4
 */

import { useState } from "react";
import { Outlet } from "react-router";
import { AppHeader } from "@/components/business/app-header";
import { AppSidebar } from "@/components/business/app-sidebar";
import { cn } from "@/lib/utils";

// TODO: Move to constants/routes.ts
const SETTINGS_TABS = [
  { id: "general", label: "General", href: "/settings" },
  { id: "branding", label: "Branding", href: "/settings/branding" },
  { id: "billing", label: "Billing", href: "/settings/billing" },
  { id: "members", label: "Members", href: "/settings/members" },
  { id: "api-keys", label: "API Keys", href: "/settings/api-keys" },
  { id: "integrations", label: "Integrations", href: "/settings/integrations" },
  {
    id: "notifications",
    label: "Notifications",
    href: "/settings/notifications",
  },
  { id: "webhooks", label: "Webhooks", href: "/settings/webhooks" },
];

// TODO: Use lucide-react icons in final implementation
const SETTINGS_NAV_ITEMS = SETTINGS_TABS.map((tab) => ({
  ...tab,
  icon: "settings", // TODO: Map to actual icons
}));

export const SettingsLayout = () => {
  // TODO: Get orgId from current-org-context in Phase 2
  const [activeTab, setActiveTab] = useState("general");

  // TODO: Wrap with SubscriptionProvider and FeatureGateProvider in Phase 4

  return (
    <div className="min-h-screen">
      {/* TODO: Add OrgSwitcher as child when context is ready */}
      <AppHeader notifications credits>
        {/* TODO: Add <OrgSwitcher /> here in Phase 6 */}
      </AppHeader>
      <div className="relative flex min-h-screen">
        {/* TODO: Pass real sidebar items from routes config */}
        <AppSidebar sidebarItems={SETTINGS_NAV_ITEMS} />
        <main className="flex-1 pt-16 transition-all duration-300 pl-16 md:pl-16 lg:pl-16">
          {/* TODO: Add tab navigation UI here */}
          <div className="mb-6 border-b">
            <nav className="flex gap-4">
              {SETTINGS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "px-3 py-2 text-sm font-medium transition-colors",
                    activeTab === tab.id
                      ? "border-b-2 border-primary text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
};
