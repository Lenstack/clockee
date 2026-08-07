import { AppSidebar } from "@/components/custom/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { PRIVATE_ROUTES, SETTINGS_ROUTES } from "@/constants/routes";
import { useMe, useSignOut } from "@/hooks/use-auth";
import { useActiveOrganization } from "@/hooks/use-organizations";
import {
  Bell,
  Building,
  CreditCard,
  Home,
  Key,
  Palette,
  Settings,
  Users,
  Webhook,
} from "lucide-react";
import { Outlet } from "react-router";

const settingsItems = [
  {
    title: "Settings",
    items: [
      {
        title: "General",
        icon: Settings,
        href: SETTINGS_ROUTES.GENERAL,
      },
      {
        title: "Billing",
        icon: CreditCard,
        href: SETTINGS_ROUTES.BILLING,
      },
      {
        title: "Branding",
        icon: Palette,
        href: SETTINGS_ROUTES.BRANDING,
      },
      {
        title: "Notifications",
        icon: Bell,
        href: SETTINGS_ROUTES.NOTIFICATIONS,
      },
      {
        title: "Members",
        icon: Users,
        href: SETTINGS_ROUTES.MEMBERS,
      },
      {
        title: "API Keys",
        icon: Key,
        href: SETTINGS_ROUTES.API_KEYS,
      },
      {
        title: "Integrations",
        icon: Building,
        href: SETTINGS_ROUTES.INTEGRATIONS,
      },
      {
        title: "Webhooks",
        icon: Webhook,
        href: SETTINGS_ROUTES.WEBHOOKS,
      },
    ],
  },
  {
    title: "Modules",
    items: [
      {
        title: "Dashboard",
        icon: Home,
        href: PRIVATE_ROUTES.DASHBOARD,
      },
    ],
  },
];

export const SettingsLayout = () => {
  const { mutate: signOut } = useSignOut();
  const { data: user } = useMe();
  const { organization } = useActiveOrganization();

  return (
    <SidebarProvider>
      <AppSidebar
        onSignOut={signOut}
        user={{
          name: user?.user?.name ?? "",
          email: user?.user?.email ?? "",
          image: user?.user?.image ?? "",
        }}
        organization={organization}
        sidebarItems={settingsItems}
      />
      <SidebarInset>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
};
