import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { ReactNode } from "react";

export default async function SettingsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const sidebarItems = [
    { label: "Dashboard", href: `/${org}/dashboard` },
    { label: "General", href: `/${org}/settings` },
    { label: "Billing", href: `/${org}/settings/billing` },
    { label: "Members", href: `/${org}/settings/members` },
    { label: "API Keys", href: `/${org}/settings/api-keys` },
    { label: "Integrations", href: `/${org}/settings/integrations` },
    { label: "Notifications", href: `/${org}/settings/notifications` },
    { label: "Webhooks", href: `/${org}/settings/webhooks` },
  ];

  return (
    <div className="h-screen flex flex-col">
      <AppHeader />
      <div className="flex flex-1 flex-col md:flex-row">
        <AppSidebar sidebarItems={sidebarItems} />
        <main>{children}</main>
      </div>
    </div>
  );
}
