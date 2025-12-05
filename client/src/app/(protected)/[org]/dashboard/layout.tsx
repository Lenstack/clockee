import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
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

  const asideItems = [
    {
      label: "Dashboard",
      href: `/${org}/dashboard`,
    },
    {
      label: "Calendar",
      href: `/${org}/dashboard/calendar`,
    },
    {
      label: "Conversations",
      href: `/${org}/dashboard/conversations`,
    },
    {
      label: "Payments",
      href: `/${org}/dashboard/payments`,
    },
    {
      label: "Services",
      href: `/${org}/dashboard/services`,
    },
    {
      label: "Resources",
      href: `/${org}/dashboard/resources`,
    },
    {
      label: "Locations",
      href: `/${org}/dashboard/locations`,
    },
    {
      label: "Contacts",
      href: `/${org}/dashboard/contacts`,
    },
    {
      label: "Agents",
      href: `/${org}/dashboard/agents`,
    },
    {
      label: "Reviews",
      href: `/${org}/dashboard/reviews`,
    },
    {
      label: "Staff",
      href: `/${org}/dashboard/staff`,
    },
    {
      label: "Waitlist",
      href: `/${org}/dashboard/waitlist`,
    },
    {
      label: "Settings",
      href: `/${org}/settings`,
    },
  ];
  return (
    <div className="h-screen flex flex-col">
      <AppHeader navItems={navItems} />
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="w-full border-b bg-background/50 p-4 md:w-64 md:border-r">
          <AppSidebar navigationItems={asideItems} />
        </aside>
        <main>{children}</main>
      </div>
    </div>
  );
}
