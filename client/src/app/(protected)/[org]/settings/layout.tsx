import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Bell,
  Brush,
  ChartArea,
  CreditCard,
  Globe,
  Key,
  Plug,
  Settings,
  Users,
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
      icon: <ChartArea className="w-5 h-5" />,
    },
    {
      label: "General",
      href: `/${org}/settings`,
      icon: <Settings className="w-5 h-5" />,
    },
    {
      label: "Branding",
      href: `/${org}/branding`,
      icon: <Brush className="w-5 h-5" />,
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
      icon: <Plug className="w-5 h-5" />,
    },
    {
      label: "Notifications",
      href: `/${org}/settings/notifications`,
      icon: <Bell className="w-5 h-5" />,
    },
    {
      label: "Webhooks",
      href: `/${org}/settings/webhooks`,
      icon: <Globe className="w-5 h-5" />,
    },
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
