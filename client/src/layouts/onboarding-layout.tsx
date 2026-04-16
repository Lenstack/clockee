import { PRIVATE_ROUTES } from "@/constants/routes";
import { Link, Outlet } from "react-router";

export const OnboardingLayout = () => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-card rounded-2xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-[380px_1fr] border">
        <div className="hidden lg:block border-r border-border bg-card p-8">
          <Link
            to={PRIVATE_ROUTES.ONBOARDING}
            className="text-xl font-semibold text-foreground"
          >
            <span className="text-xl font-semibold tracking-tight">
              Onboarding
            </span>
          </Link>
        </div>
        <div className="flex flex-col min-h-150 lg:min-h-175">
          <div className="flex-1 p-8 lg:p-12">
            <div>
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
