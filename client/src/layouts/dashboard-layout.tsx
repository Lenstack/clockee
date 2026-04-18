import { AppSidebar } from "@/components/custom/app-sidebar";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { Outlet } from "react-router";
import { useSignOut, useMe } from "@/hooks/use-auth";
import {
  useActiveOrganization,
  useSwitchOrganization,
} from "@/hooks/use-organizations";

export const DashboardLayout = () => {
  const { mutate: signOut } = useSignOut();
  const { data: user } = useMe();
  const { organization, organizations, activeOrganizationId } =
    useActiveOrganization();
  const { mutate: switchOrg } = useSwitchOrganization();

  return (
    <SidebarProvider>
      <AppSidebar
        onSignOut={signOut}
        user={{
          name: user?.user?.name ?? "",
          email: user?.user?.email ?? "",
          image: user?.user?.image ?? "",
        }}
        organization={organization}
        organizations={organizations}
        activeOrganizationId={activeOrganizationId}
        onSwitchOrganization={switchOrg}
      />
      <SidebarInset>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
};
