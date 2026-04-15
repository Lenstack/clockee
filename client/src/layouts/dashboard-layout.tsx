import { DashboardSidebar } from "@/components/custom/dashboard-sidebar";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { Outlet } from "react-router";
import { useSignOut } from "@/hooks/use-auth";
import { useStore } from "@nanostores/react";
import { $user } from "@/stores/auth.store";

export const DashboardLayout = () => {
  const { mutate: signOut } = useSignOut();
  const user = useStore($user);

  return (
    <SidebarProvider>
      <DashboardSidebar onSignOut={signOut} user={user} />
      <SidebarInset>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
};
