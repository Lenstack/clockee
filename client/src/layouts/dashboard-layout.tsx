import { DashboardSidebar } from "@/components/custom/dashboard-sidebar";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { Outlet } from "react-router";
import { useSignOut } from "@/hooks/use-auth";
import { useStore } from "@nanostores/react";
import { $activeOrganizationId, $user } from "@/stores/auth.store";
import { useOrganization } from "@/hooks/use-organizations";

export const DashboardLayout = () => {
  const { mutate: signOut } = useSignOut();
  const user = useStore($user);
  const activeOrganizationId = useStore($activeOrganizationId);

  const { data: orgData } = useOrganization(activeOrganizationId ?? "");
  const organization = orgData?.organization
    ? {
        name: orgData.organization.name,
        plan: orgData.organization.plan,
        logoUrl: orgData.organization.logo_url,
      }
    : undefined;

  return (
    <SidebarProvider>
      <DashboardSidebar
        onSignOut={signOut}
        user={user}
        organization={organization}
      />
      <SidebarInset>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
};
