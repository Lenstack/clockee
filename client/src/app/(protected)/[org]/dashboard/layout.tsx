import Header from "@/components/app-header";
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
  ];
  return (
    <div>
      <Header navItems={navItems} />
      <main>{children}</main>
    </div>
  );
}
