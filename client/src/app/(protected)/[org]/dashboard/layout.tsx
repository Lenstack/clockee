import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Blocks,
  Bot,
  Building,
  Calendar,
  ChartArea,
  Clock,
  Cog,
  HandCoins,
  HandPlatter,
  Library,
  List,
  Map,
  MessageSquare,
  Star,
  Users,
} from "lucide-react";
import { ReactNode } from "react";

export default async function DashboardLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const navItems = [{ label: "Organizations", href: `/orgs` }];

  const sidebarItems = [
    {
      label: "Organizations",
      href: `/orgs`,
      icon: <Building className="w-5 h-5" />,
    },
    {
      label: "Dashboard",
      href: `/${org}/dashboard`,
      icon: <ChartArea className="w-5 h-5" />,
    },
    {
      label: "Scheduling",
      href: `/${org}/dashboard/scheduling`,
      icon: <Clock className="w-5 h-5" />,
    },
    {
      label: "Conversations",
      href: `/${org}/dashboard/conversations`,
      icon: <MessageSquare className="w-5 h-5" />,
    },
    {
      label: "Payments",
      href: `/${org}/dashboard/payments`,
      icon: <HandCoins className="w-5 h-5" />,
    },
    {
      label: "Services",
      href: `/${org}/dashboard/services`,
      icon: <HandPlatter className="w-5 h-5" />,
    },
    {
      label: "Resources",
      href: `/${org}/dashboard/resources`,
      icon: <Blocks className="w-5 h-5" />,
    },
    {
      label: "Locations",
      href: `/${org}/dashboard/locations`,
      icon: <Map className="w-5 h-5" />,
    },
    {
      label: "Contacts",
      href: `/${org}/dashboard/contacts`,
      icon: <Library className="w-5 h-5" />,
    },
    {
      label: "Agents",
      href: `/${org}/dashboard/agents`,
      icon: <Bot className="w-5 h-5" />,
    },
    {
      label: "Reviews",
      href: `/${org}/dashboard/reviews`,
      icon: <Star className="w-5 h-5" />,
    },
    {
      label: "Staff",
      href: `/${org}/dashboard/staff`,
      icon: <Users className="w-5 h-5" />,
    },
    {
      label: "Waitlist",
      href: `/${org}/dashboard/waitlist`,
      icon: <List className="w-5 h-5" />,
    },
    {
      label: "Settings",
      href: `/${org}/settings`,
      icon: <Cog className="w-5 h-5" />,
    },
  ];
  return (
    <div className="h-screen flex flex-col">
      <AppHeader navItems={navItems} />
      <div className="flex flex-1 flex-col md:flex-row">
        <AppSidebar sidebarItems={sidebarItems} />
        <main className="w-full">{children}</main>
      </div>
    </div>
  );
}
