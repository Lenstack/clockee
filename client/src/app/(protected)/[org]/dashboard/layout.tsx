import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { createServerApi } from "@/lib/wrapper";
import {
  Blocks,
  Bot,
  Building,
  Calendar,
  ChartPie,
  Clock,
  Cog,
  HandCoins,
  HandPlatter,
  List,
  Map,
  MessageSquare,
  Shirt,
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
  const api = await createServerApi("private");
  const response = await api.notifications.GetNotifications({
    type: "email",
    category: "system",
    priority: 5,
    unread_only: false,
  });

  const sidebarItems = [
    {
      label: "Organizations",
      href: `/orgs`,
      icon: <Building className="w-5 h-5" />,
    },
    {
      label: "Dashboard",
      href: `/${org}/dashboard`,
      icon: <ChartPie className="w-5 h-5" />,
    },
    {
      label: "Calendar",
      href: `/${org}/dashboard/calendar`,
      icon: <Calendar className="w-5 h-5" />,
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
      icon: <Users className="w-5 h-5" />,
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
      icon: <Shirt className="w-5 h-5" />,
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
    <div className="min-h-screen">
      <AppHeader notifications={response.notifications} />
      <div className="relative flex min-h-screen">
        <AppSidebar sidebarItems={sidebarItems} />
        <main className="flex-1 pt-16 transition-all duration-300 pl-16 md:pl-16 lg:pl-16">
          {children}
        </main>
      </div>
    </div>
  );
}
