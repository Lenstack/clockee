import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { ReactNode } from "react";

export default async function AccountLayout({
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
    },
    {
      label: "General",
      href: `/account`,
    },
    {
      label: "Profile",
      href: `/account/profile`,
    },
    {
      label: "Security",
      href: `/account/security`,
    },
  ];
  return (
    <div className="h-screen flex flex-col">
      <AppHeader navItems={navItems} />
      <div className="flex flex-1 flex-col md:flex-row">
        <AppSidebar sidebarItems={sidebarItems} />
        <main>{children}</main>
      </div>
    </div>
  );
}
