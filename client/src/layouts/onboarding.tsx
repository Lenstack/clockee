import { AppHeader } from "@/components/app-header";
import { Outlet } from "react-router";

export const OnboardingLayout = () => {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="pt-32 p-4">
        <Outlet />
      </main>
    </div>
  );
};
