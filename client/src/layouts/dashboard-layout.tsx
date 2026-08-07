import { AppSidebar } from "@/components/custom/app-sidebar";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { Outlet } from "react-router";
import { useSignOut, useMe } from "@/hooks/use-auth";
import { useActiveOrganization } from "@/hooks/use-organizations";
import { PRIVATE_ROUTES, SETTINGS_ROUTES } from "@/constants/routes";
import {
  Bot,
  Calendar,
  Clock,
  CreditCard,
  Home,
  ListCheck,
  MapPin,
  MessageSquare,
  Package,
  Settings,
  Star,
  UserPlus,
  Users,
  Wrench,
} from "lucide-react";

const dashboardItems = [
  {
    title: "Modules",
    items: [
      {
        title: "Dashboard",
        icon: Home,
        href: PRIVATE_ROUTES.DASHBOARD,
      },
      {
        title: "Calendar",
        icon: Calendar,
        href: PRIVATE_ROUTES.CALENDAR,
      },
      {
        title: "Scheduling",
        icon: Clock,
        href: PRIVATE_ROUTES.SCHEDULING,
      },
      {
        title: "Conversations",
        icon: MessageSquare,
        href: PRIVATE_ROUTES.CONVERSATIONS,
      },
      {
        title: "AI Agents",
        icon: Bot,
        href: PRIVATE_ROUTES.AGENTS,
      },
      {
        title: "Contacts",
        icon: Users,
        href: PRIVATE_ROUTES.CONTACTS,
      },
      {
        title: "Payments",
        icon: CreditCard,
        href: PRIVATE_ROUTES.PAYMENTS,
      },
      {
        title: "Locations",
        icon: MapPin,
        href: PRIVATE_ROUTES.LOCATIONS,
      },
      {
        title: "Resources",
        icon: Package,
        href: PRIVATE_ROUTES.RESOURCES,
      },
      {
        title: "Reviews",
        icon: Star,
        href: PRIVATE_ROUTES.REVIEWS,
      },
      {
        title: "Staff",
        icon: UserPlus,
        href: PRIVATE_ROUTES.STAFF,
      },
      {
        title: "Services",
        icon: Wrench,
        href: PRIVATE_ROUTES.SERVICES,
      },
      {
        title: "Waitlist",
        icon: ListCheck,
        href: PRIVATE_ROUTES.WAITLIST,
      },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        title: "Settings",
        icon: Settings,
        href: PRIVATE_ROUTES.SETTINGS,
        relative: SETTINGS_ROUTES.GENERAL,
      },
    ],
  },
];

export const DashboardLayout = () => {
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
        sidebarItems={dashboardItems}
      />
      <SidebarInset>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
};
