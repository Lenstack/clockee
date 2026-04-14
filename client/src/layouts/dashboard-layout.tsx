import { HeaderContainer } from "@/containers/dashboard/header-container";
import { Outlet } from "react-router";

export const DashboardLayout = () => {
  return (
    <div>
      <HeaderContainer />
      <Outlet />
    </div>
  );
};
