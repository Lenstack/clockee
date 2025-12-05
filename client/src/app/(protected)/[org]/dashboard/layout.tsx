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

  const navItems = [
    { label: "Dashboard", href: `/${org}/dashboard` },
    { label: "Settings", href: `/${org}/settings` },
    { label: "Organizations", href: `/orgs` },
  ];
  return (
    <div className="h-screen flex flex-col">
      <AppHeader navItems={navItems} />
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="w-full border-b bg-background/50 p-4 md:w-64 md:border-r">
          <AppSidebar navigationItems={navItems} />
        </aside>
        <main>{children}</main>
      </div>
    </div>
  );
}
