import { HeaderContainer } from "@/containers/organizations/header-container";
import { Outlet } from "react-router";

export const OrganizationsLayout = () => {
  return (
    <div className="space-y-4">
      <HeaderContainer />
      <Outlet />
    </div>
  );
};
