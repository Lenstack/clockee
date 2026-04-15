import { DashboardSidebar } from "@/components/custom/dashboard-sidebar";
import { HeaderContainer } from "@/containers/dashboard/header-container";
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
      <DashboardSidebar
        onSignOut={signOut}
        userName={user?.name || "User"}
        userEmail={user?.email || ""}
        userImage={user?.image}
      />
      <SidebarInset>
        <HeaderContainer />
        <main className="flex-1 overflow-auto">
          <div className="container mx-auto p-4 md:p-6 lg:p-8">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
};
