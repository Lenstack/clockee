import Header from "@/components/header";
import { ReactNode } from "react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const navItems = [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Settings", href: "/settings" },
  ];
  return (
    <div>
      <Header navItems={navItems} />
      <main>{children}</main>
    </div>
  );
}
