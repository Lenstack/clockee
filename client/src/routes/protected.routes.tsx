/**
 * Protected Routes
 * 
 * Routes that require authentication.
 */

import { authGuard } from '@/guards/auth-guard';
import { DashboardLayout } from '@/layouts/dashboard-layout';

// Pages
import DashboardPage from '@/pages/protected/dashboard';
import AgentsPage from '@/pages/protected/agents';
import ConversationsPage from '@/pages/protected/conversations';
import CalendarPage from '@/pages/protected/calendar';
import SchedulingPage from '@/pages/protected/scheduling';
import ServicesPage from '@/pages/protected/services';
import CustomersPage from '@/pages/protected/customers';
import PaymentsPage from '@/pages/protected/payments';
import LocationsPage from '@/pages/protected/locations';
import ResourcesPage from '@/pages/protected/resources';
import ReviewsPage from '@/pages/protected/reviews';
import StaffPage from '@/pages/protected/staff';
import WaitlistPage from '@/pages/protected/waitlist';
import OrganizationsPage from '@/pages/protected/organizations/organizations';
import CreateOrganizationPage from '@/pages/protected/organizations/create';
import OnboardingPage from '@/pages/protected/onboarding/onboarding';

// Nested routes
import { settingsRoutes } from './settings.routes';
import { accountRoutes } from './account.routes';

// Demo (development only - remove in production)
import CustomSheetDemo from '@/pages/demo/custom-sheet-demo';

export const protectedRoutes = authGuard.protect([
  {
    path: '/dashboard',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
    ],
  },
  {
    path: '/agents',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <AgentsPage /> },
    ],
  },
  {
    path: '/conversations',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <ConversationsPage /> },
    ],
  },
  {
    path: '/calendar',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <CalendarPage /> },
    ],
  },
  {
    path: '/scheduling',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <SchedulingPage /> },
    ],
  },
  {
    path: '/services',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <ServicesPage /> },
    ],
  },
  {
    path: '/customers',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <CustomersPage /> },
    ],
  },
  {
    path: '/payments',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <PaymentsPage /> },
    ],
  },
  {
    path: '/locations',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <LocationsPage /> },
    ],
  },
  {
    path: '/resources',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <ResourcesPage /> },
    ],
  },
  {
    path: '/reviews',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <ReviewsPage /> },
    ],
  },
  {
    path: '/staff',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <StaffPage /> },
    ],
  },
  {
    path: '/waitlist',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <WaitlistPage /> },
    ],
  },
  {
    path: '/organizations',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <OrganizationsPage /> },
      { path: 'create', element: <CreateOrganizationPage /> },
    ],
  },
  {
    path: '/onboarding',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <OnboardingPage /> },
    ],
  },
  // Settings nested routes
  ...settingsRoutes,
  // Account nested routes
  ...accountRoutes,
  // Demo routes (development only - remove before production)
  {
    path: '/demo/custom-sheet',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <CustomSheetDemo /> },
    ],
  },
]);

export default protectedRoutes;
