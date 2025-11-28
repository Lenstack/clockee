import { AppHeader } from "@/components/app-header";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useAuth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReactNode } from "react";

export default async function DashboardLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  const auth = await useAuth();

  if (!auth.isAuthenticated) redirect(PUBLIC_ROUTES.SIGN_IN);

  const navItems = [
    { label: "Dashboard", href: `/${org}/dashboard` },
    { label: "Settings", href: `/${org}/settings` },
  ];
  return (
    <div>
      <AppHeader navItems={navItems} />
      <main>{children}</main>
    </div>
  );
}
