import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Bell,
  ChartPie,
  CreditCard,
  Key,
  Palette,
  Puzzle,
  Settings,
  Users,
  Webhook,
} from "lucide-react";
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
    {
      label: "Dashboard",
      href: `/${org}/dashboard`,
      icon: <ChartPie className="w-5 h-5" />,
    },
    {
      label: "General",
      href: `/${org}/settings`,
      icon: <Settings className="w-5 h-5" />,
    },
    {
      label: "Branding",
      href: `/${org}/settings/branding`,
      icon: <Palette className="w-5 h-5" />,
    },
    {
      label: "Billing",
      href: `/${org}/settings/billing`,
      icon: <CreditCard className="w-5 h-5" />,
    },
    {
      label: "Members",
      href: `/${org}/settings/members`,
      icon: <Users className="w-5 h-5" />,
    },
    {
      label: "API Keys",
      href: `/${org}/settings/api-keys`,
      icon: <Key className="w-5 h-5" />,
    },
    {
      label: "Integrations",
      href: `/${org}/settings/integrations`,
      icon: <Puzzle className="w-5 h-5" />,
    },
    {
      label: "Notifications",
      href: `/${org}/settings/notifications`,
      icon: <Bell className="w-5 h-5" />,
    },
    {
      label: "Webhooks",
      href: `/${org}/settings/webhooks`,
      icon: <Webhook className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen">
      <AppHeader />
      <div className="relative flex min-h-screen">
        <AppSidebar sidebarItems={sidebarItems} />
        <main className="flex-1 pt-16 transition-all duration-300 pl-16 md:pl-16 lg:pl-16">
          {children}
        </main>
      </div>
    </div>
  );
}
