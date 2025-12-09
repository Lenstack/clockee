import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { Bell, Building, Shield, UserPen, Wrench } from "lucide-react";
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
      icon: <Building className="w-5 h-5" />,
    },
    {
      label: "General",
      href: `/account`,
      icon: <Wrench className="w-5 h-5" />,
    },
    {
      label: "Profile",
      href: `/account/profile`,
      icon: <UserPen className="w-5 h-5" />,
    },
    {
      label: "Security",
      href: `/account/security`,
      icon: <Shield className="w-5 h-5" />,
    },
    {
      label: "Notifications",
      href: `/account/notifications`,
      icon: <Bell className="w-5 h-5" />,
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
