import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import {
  ArrowLeft,
  Blocks,
  Bot,
  Calendar,
  ChartPie,
  Clock,
  Cog,
  HandCoins,
  HandPlatter,
  List,
  MapIcon,
  MessageSquare,
  Shirt,
  Star,
  Users,
} from "lucide-react";
import { Outlet, useParams } from "react-router";

export const DashboardLayout = () => {
  const { organization } = useParams();

  const sidebarItems = [
    {
      label: "Go Back",
      href: `/organizations`,
      icon: <ArrowLeft className="w-5 h-5" />,
    },
    {
      label: "Dashboard",
      href: `/${organization}/dashboard`,
      icon: <ChartPie className="w-5 h-5" />,
    },
    {
      label: "Calendar",
      href: `/${organization}/dashboard/calendar`,
      icon: <Calendar className="w-5 h-5" />,
    },
    {
      label: "Scheduling",
      href: `/${organization}/dashboard/scheduling`,
      icon: <Clock className="w-5 h-5" />,
    },
    {
      label: "Conversations",
      href: `/${organization}/dashboard/conversations`,
      icon: <MessageSquare className="w-5 h-5" />,
    },
    {
      label: "Payments",
      href: `/${organization}/dashboard/payments`,
      icon: <HandCoins className="w-5 h-5" />,
    },
    {
      label: "Services",
      href: `/${organization}/dashboard/services`,
      icon: <HandPlatter className="w-5 h-5" />,
    },
    {
      label: "Resources",
      href: `/${organization}/dashboard/resources`,
      icon: <Blocks className="w-5 h-5" />,
    },
    {
      label: "Locations",
      href: `/${organization}/dashboard/locations`,
      icon: <MapIcon className="w-5 h-5" />,
    },
    {
      label: "Contacts",
      href: `/${organization}/dashboard/contacts`,
      icon: <Users className="w-5 h-5" />,
    },
    {
      label: "Agents",
      href: `/${organization}/dashboard/agents`,
      icon: <Bot className="w-5 h-5" />,
    },
    {
      label: "Reviews",
      href: `/${organization}/dashboard/reviews`,
      icon: <Star className="w-5 h-5" />,
    },
    {
      label: "Staff",
      href: `/${organization}/dashboard/staff`,
      icon: <Shirt className="w-5 h-5" />,
    },
    {
      label: "Waitlist",
      href: `/${organization}/dashboard/waitlist`,
      icon: <List className="w-5 h-5" />,
    },
    {
      label: "Settings",
      href: `/${organization}/settings`,
      icon: <Cog className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen">
      <AppHeader notifications credits />
      <div className="relative flex min-h-screen">
        <AppSidebar sidebarItems={sidebarItems} />
        <main className="flex-1 pt-16 transition-all duration-300 pl-16 md:pl-16 lg:pl-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
