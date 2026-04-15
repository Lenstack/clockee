import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  Calendar,
  Clock,
  MessageSquare,
  Bot,
  Users,
  CreditCard,
  MapPin,
  Package,
  Star,
  UserPlus,
  List,
  Home,
  Wrench,
} from "lucide-react";
import { Link, useLocation } from "react-router";
import { PRIVATE_ROUTES } from "@/constants/routes";

const dashboardItems = [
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
];

const businessItems = [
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
    icon: List,
    href: PRIVATE_ROUTES.WAITLIST,
  },
];

export const DashboardSidebar = () => {
  const location = useLocation();

  const isActive = (href: string, relative?: string) => {
    const fullPath = relative ? `${href}/${relative}` : href;
    return (
      location.pathname === fullPath ||
      (relative === undefined && location.pathname.startsWith(fullPath))
    );
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg">
              <Link to={PRIVATE_ROUTES.DASHBOARD}>Dashboard</Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Dashboard</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {dashboardItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={isActive(item.href)}
                    tooltip={item.title}
                  >
                    <Link to={item.href}>{item.title}</Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Business</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {businessItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={isActive(item.href)}
                    tooltip={item.title}
                  >
                    <Link to={item.href}>{item.title}</Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
};
