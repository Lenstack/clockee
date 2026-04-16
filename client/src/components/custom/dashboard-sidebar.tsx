import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  Settings,
  Building,
  Wrench,
  Bell,
  Key,
  Webhook,
  Palette,
  User,
  Shield,
  LogOut,
  ChevronsUpDown,
  Check,
} from "lucide-react";
import { Link, useLocation } from "react-router";
import {
  PRIVATE_ROUTES,
  SETTINGS_ROUTES,
  ACCOUNT_ROUTES,
} from "@/constants/routes";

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

const integrationsItems = [
  {
    title: "Integrations",
    icon: Building,
    href: PRIVATE_ROUTES.INTEGRATIONS,
  },
];

const settingsItems = [
  {
    title: "General",
    icon: Settings,
    href: PRIVATE_ROUTES.SETTINGS,
    relative: SETTINGS_ROUTES.GENERAL,
  },
  {
    title: "Billing",
    icon: CreditCard,
    href: PRIVATE_ROUTES.SETTINGS,
    relative: SETTINGS_ROUTES.BILLING,
  },
  {
    title: "Branding",
    icon: Palette,
    href: PRIVATE_ROUTES.SETTINGS,
    relative: SETTINGS_ROUTES.BRANDING,
  },
  {
    title: "Notifications",
    icon: Bell,
    href: PRIVATE_ROUTES.SETTINGS,
    relative: SETTINGS_ROUTES.NOTIFICATIONS,
  },
  {
    title: "Members",
    icon: Users,
    href: PRIVATE_ROUTES.SETTINGS,
    relative: SETTINGS_ROUTES.MEMBERS,
  },
  {
    title: "API Keys",
    icon: Key,
    href: PRIVATE_ROUTES.SETTINGS,
    relative: SETTINGS_ROUTES.API_KEYS,
  },
  {
    title: "Webhooks",
    icon: Webhook,
    href: PRIVATE_ROUTES.SETTINGS,
    relative: SETTINGS_ROUTES.WEBHOOKS,
  },
];

const accountItems = [
  {
    title: "Profile",
    icon: User,
    href: PRIVATE_ROUTES.ACCOUNT,
    relative: ACCOUNT_ROUTES.PROFILE,
  },
  {
    title: "Security",
    icon: Shield,
    href: PRIVATE_ROUTES.ACCOUNT,
    relative: ACCOUNT_ROUTES.SECURITY,
  },
  {
    title: "Preferences",
    icon: Settings,
    href: PRIVATE_ROUTES.ACCOUNT,
    relative: ACCOUNT_ROUTES.PREFERENCES,
  },
  {
    title: "Notifications",
    icon: Bell,
    href: PRIVATE_ROUTES.ACCOUNT,
    relative: ACCOUNT_ROUTES.NOTIFICATIONS,
  },
];

interface DashboardSidebarProps {
  onSignOut?: () => void;
  user: {
    name: string;
    email: string;
    image: string;
  };
  organization?: {
    id: string;
    name: string;
    plan: string;
    logoUrl: string;
  };
  organizations?: {
    id: string;
    name: string;
    logoUrl: string;
  }[];
  activeOrganizationId?: string;
  onSwitchOrganization?: (id: string) => void;
}

export const DashboardSidebar = ({
  onSignOut,
  user,
  organization,
  organizations = [],
  activeOrganizationId,
  onSwitchOrganization,
}: DashboardSidebarProps) => {
  const location = useLocation();

  const isActive = (href: string, relative?: string) => {
    const fullPath = relative ? `${href}/${relative}` : href;
    return location.pathname === fullPath;
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger className="w-full">
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent"
                >
                  <Avatar className="size-8 rounded-lg">
                    {organization?.logoUrl ? (
                      <AvatarImage
                        src={organization.logoUrl}
                        alt={organization.name}
                      />
                    ) : (
                      <AvatarFallback className="rounded-lg">
                        <Building className="size-4" />
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">
                      {organization?.name ?? "Select Organization"}
                    </span>
                    <span className="truncate text-xs">
                      {organization?.plan}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="start" sideOffset={4}>
                {organizations.map((org) => (
                  <DropdownMenuItem
                    key={org.id}
                    onClick={() => onSwitchOrganization?.(org.id)}
                  >
                    <Avatar className="size-6 rounded-sm">
                      {org.logoUrl ? (
                        <AvatarImage src={org.logoUrl} alt={org.name} />
                      ) : (
                        <AvatarFallback className="rounded-sm text-xs">
                          {org.name.charAt(0)}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <span className="flex-1 truncate">{org.name}</span>
                    {org.id === activeOrganizationId && (
                      <Check className="size-4" />
                    )}
                  </DropdownMenuItem>
                ))}
                {organizations.length > 0 && <DropdownMenuSeparator />}
                <Link to={PRIVATE_ROUTES.ORGANIZATIONS}>
                  <DropdownMenuItem>
                    <Building className="size-4" />
                    Manage Organizations
                  </DropdownMenuItem>
                </Link>
              </DropdownMenuContent>
            </DropdownMenu>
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
                  <Link to={item.href}>
                    <SidebarMenuButton
                      isActive={isActive(item.href)}
                      tooltip={item.title}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </Link>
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
                  <Link to={item.href}>
                    <SidebarMenuButton
                      isActive={isActive(item.href)}
                      tooltip={item.title}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Integrations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {integrationsItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <Link to={item.href}>
                    <SidebarMenuButton
                      isActive={isActive(item.href)}
                      tooltip={item.title}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Settings</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {settingsItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <Link to={item.href}>
                    <SidebarMenuButton
                      isActive={isActive(item.href, item.relative)}
                      tooltip={item.title}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger className="w-full">
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={user.image} alt={user.name} />
                    <AvatarFallback className="rounded-lg">
                      {user.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{user.name}</span>
                    <span className="truncate text-xs">{user.email}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="end" sideOffset={4}>
                <SidebarMenu>
                  {accountItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <Link to={item.href}>
                        <SidebarMenuButton size="sm">
                          <item.icon />
                          {item.title}
                        </SidebarMenuButton>
                      </Link>
                    </SidebarMenuItem>
                  ))}
                  {onSignOut && (
                    <SidebarMenuItem>
                      <SidebarMenuButton onClick={onSignOut}>
                        <LogOut />
                        Sign Out
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                </SidebarMenu>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
};
