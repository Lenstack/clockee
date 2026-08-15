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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Settings,
  Building,
  Bell,
  User,
  Shield,
  LogOut,
  ChevronsUpDown,
  type LucideIcon,
} from "lucide-react";
import { Link, useLocation } from "react-router";
import { PRIVATE_ROUTES, ACCOUNT_ROUTES } from "@/constants/routes";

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

interface AppSidebarProps {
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
  sidebarItems: {
    title: string;
    items: {
      title: string;
      icon: LucideIcon;
      href: string;
      relative?: string;
    }[];
  }[];
}

export const AppSidebar = ({
  onSignOut,
  user,
  organization,
  sidebarItems,
}: AppSidebarProps) => {
  const location = useLocation();

  const isActive = (href: string, relative?: string) => {
    const fullPath = relative ? `${href}/${relative}` : href;
    return location.pathname === fullPath;
  };

  return (
    <Sidebar collapsible="icon" variant="floating">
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
                      {organization?.name.toUpperCase() ??
                        "Select Organization"}
                    </span>
                    <span className="truncate text-xs">
                      {organization?.plan.toUpperCase()}
                    </span>
                  </div>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="start" sideOffset={4}>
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
        {sidebarItems.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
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
        ))}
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
