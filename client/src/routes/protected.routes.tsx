/**
 * Protected Routes
 *
 * Routes that require authentication.
 */

import { DashboardLayout } from "@/layouts/dashboard-layout";

// Dashboard pages
import { DashboardPage } from "@/pages/(protected)/(dashboard)/dashboard/dashboard";
import { AgentsPage } from "@/pages/(protected)/(dashboard)/dashboard/agents";
import { ConversationsPage } from "@/pages/(protected)/(dashboard)/dashboard/conversations";
import { CalendarPage } from "@/pages/(protected)/(dashboard)/dashboard/calendar";
import { SchedulingPage } from "@/pages/(protected)/(dashboard)/dashboard/scheduling";
import { ServicesPage } from "@/pages/(protected)/(dashboard)/dashboard/services";
import { ContactsPage } from "@/pages/(protected)/(dashboard)/dashboard/contacts";
import { PaymentsPage } from "@/pages/(protected)/(dashboard)/dashboard/payments";
import { LocationsPage } from "@/pages/(protected)/(dashboard)/dashboard/locations";
import { ResourcesPage } from "@/pages/(protected)/(dashboard)/dashboard/resources";
import { ReviewsPage } from "@/pages/(protected)/(dashboard)/dashboard/reviews";
import { StaffPage } from "@/pages/(protected)/(dashboard)/dashboard/staff";
import { WaitlistPage } from "@/pages/(protected)/(dashboard)/dashboard/waitlist";

// Organizations
import { OrganizationsPage } from "@/pages/(protected)/(organizations)/organizations/organizations";
import { CreateOrganizationPage } from "@/pages/(protected)/(organizations)/organizations/create";

// Onboarding
import { OnboardingPage } from "@/pages/(protected)/(onboarding)/onboarding/onboarding";

// Nested routes
import { settingsRoutes } from "@/routes/settings.routes";
import { accountRoutes } from "@/routes/account.routes";
import { PRIVATE_ROUTES } from "@/constants/routes";
import { authGuard } from "@/guards/auth-guard";

export const protectedRoutes = authGuard.protect([
  {
    path: PRIVATE_ROUTES.DASHBOARD,
    element: <DashboardLayout />,
    children: [{ index: true, element: <DashboardPage /> }],
  },
  {
    path: PRIVATE_ROUTES.AGENTS,
    element: <DashboardLayout />,
    children: [{ index: true, element: <AgentsPage /> }],
  },
  {
    path: PRIVATE_ROUTES.CONVERSATIONS,
    element: <DashboardLayout />,
    children: [{ index: true, element: <ConversationsPage /> }],
  },
  {
    path: PRIVATE_ROUTES.CALENDAR,
    element: <DashboardLayout />,
    children: [{ index: true, element: <CalendarPage /> }],
  },
  {
    path: PRIVATE_ROUTES.SCHEDULING,
    element: <DashboardLayout />,
    children: [{ index: true, element: <SchedulingPage /> }],
  },
  {
    path: PRIVATE_ROUTES.SERVICES,
    element: <DashboardLayout />,
    children: [{ index: true, element: <ServicesPage /> }],
  },
  {
    path: PRIVATE_ROUTES.CONTACTS,
    element: <DashboardLayout />,
    children: [{ index: true, element: <ContactsPage /> }],
  },
  {
    path: PRIVATE_ROUTES.PAYMENTS,
    element: <DashboardLayout />,
    children: [{ index: true, element: <PaymentsPage /> }],
  },
  {
    path: PRIVATE_ROUTES.LOCATIONS,
    element: <DashboardLayout />,
    children: [{ index: true, element: <LocationsPage /> }],
  },
  {
    path: PRIVATE_ROUTES.RESOURCES,
    element: <DashboardLayout />,
    children: [{ index: true, element: <ResourcesPage /> }],
  },
  {
    path: PRIVATE_ROUTES.REVIEWS,
    element: <DashboardLayout />,
    children: [{ index: true, element: <ReviewsPage /> }],
  },
  {
    path: PRIVATE_ROUTES.STAFF,
    element: <DashboardLayout />,
    children: [{ index: true, element: <StaffPage /> }],
  },
  {
    path: PRIVATE_ROUTES.WAITLIST,
    element: <DashboardLayout />,
    children: [{ index: true, element: <WaitlistPage /> }],
  },
  {
    path: PRIVATE_ROUTES.ORGANIZATIONS,
    element: <DashboardLayout />,
    children: [
      { index: true, element: <OrganizationsPage /> },
      {
        path: PRIVATE_ROUTES.CREATE_ORGANIZATION,
        element: <CreateOrganizationPage />,
      },
    ],
  },
  {
    path: PRIVATE_ROUTES.ONBOARDING,
    element: <DashboardLayout />,
    children: [{ index: true, element: <OnboardingPage /> }],
  },
  ...[settingsRoutes],
  ...[accountRoutes],
]);
