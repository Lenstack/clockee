/**
 * Protected Routes
 *
 * Routes that require authentication.
 */

import { authGuard } from "@/guards/auth-guard";
import { DashboardLayout } from "@/layouts/dashboard-layout";

// Dashboard pages
import { DashboardPage } from "@/pages/(protected)/(dashboard)/dashboard";
import { AgentsPage } from "@/pages/(protected)/(dashboard)/agents";
import { ConversationsPage } from "@/pages/(protected)/(dashboard)/conversations";
import { CalendarPage } from "@/pages/(protected)/(dashboard)/calendar";
import { SchedulingPage } from "@/pages/(protected)/(dashboard)/scheduling";
import { ServicesPage } from "@/pages/(protected)/(dashboard)/services";
import { CustomersPage } from "@/pages/(protected)/(dashboard)/customers";
import { PaymentsPage } from "@/pages/(protected)/(dashboard)/payments";
import { LocationsPage } from "@/pages/(protected)/(dashboard)/locations";
import { ResourcesPage } from "@/pages/(protected)/(dashboard)/resources";
import { ReviewsPage } from "@/pages/(protected)/(dashboard)/reviews";
import { StaffPage } from "@/pages/(protected)/(dashboard)/staff";
import { WaitlistPage } from "@/pages/(protected)/(dashboard)/waitlist";

// Organizations
import { OrganizationsPage } from "@/pages/(protected)/(organizations)/organizations/organizations";
import { CreateOrganizationPage } from "@/pages/(protected)/(organizations)/organizations/create";

// Onboarding
import { OnboardingPage } from "@/pages/protected/onboarding/onboarding";

// Nested routes
import { settingsRoutes } from "./settings.routes";
import { accountRoutes } from "./account.routes";

export const protectedRoutes = authGuard.protect([
  {
    path: "/dashboard",
    element: <DashboardLayout />,
    children: [{ index: true, element: <DashboardPage /> }],
  },
  {
    path: "/agents",
    element: <DashboardLayout />,
    children: [{ index: true, element: <AgentsPage /> }],
  },
  {
    path: "/conversations",
    element: <DashboardLayout />,
    children: [{ index: true, element: <ConversationsPage /> }],
  },
  {
    path: "/calendar",
    element: <DashboardLayout />,
    children: [{ index: true, element: <CalendarPage /> }],
  },
  {
    path: "/scheduling",
    element: <DashboardLayout />,
    children: [{ index: true, element: <SchedulingPage /> }],
  },
  {
    path: "/services",
    element: <DashboardLayout />,
    children: [{ index: true, element: <ServicesPage /> }],
  },
  {
    path: "/customers",
    element: <DashboardLayout />,
    children: [{ index: true, element: <CustomersPage /> }],
  },
  {
    path: "/payments",
    element: <DashboardLayout />,
    children: [{ index: true, element: <PaymentsPage /> }],
  },
  {
    path: "/locations",
    element: <DashboardLayout />,
    children: [{ index: true, element: <LocationsPage /> }],
  },
  {
    path: "/resources",
    element: <DashboardLayout />,
    children: [{ index: true, element: <ResourcesPage /> }],
  },
  {
    path: "/reviews",
    element: <DashboardLayout />,
    children: [{ index: true, element: <ReviewsPage /> }],
  },
  {
    path: "/staff",
    element: <DashboardLayout />,
    children: [{ index: true, element: <StaffPage /> }],
  },
  {
    path: "/waitlist",
    element: <DashboardLayout />,
    children: [{ index: true, element: <WaitlistPage /> }],
  },
  {
    path: "/organizations",
    element: <DashboardLayout />,
    children: [
      { index: true, element: <OrganizationsPage /> },
      { path: "create", element: <CreateOrganizationPage /> },
    ],
  },
  {
    path: "/onboarding",
    element: <DashboardLayout />,
    children: [{ index: true, element: <OnboardingPage /> }],
  },
  // Settings nested routes
  ...[settingsRoutes],
  // Account nested routes
  ...[accountRoutes],
]);

export default protectedRoutes;
