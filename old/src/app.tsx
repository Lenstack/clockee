/**
 * App Router
 * 
 * Main application router with route guards and providers.
 * Implements multi-tenant route protection:
 * - AuthGuard: Requires authentication
 * - OrgGuard: Requires organization context
 * - SubscriptionGuard: Requires specific plan for premium features
 * - PermissionGuard: Requires specific permissions
 */

import { AppProviders } from '@/providers/app-providers';
import { AccountLayout } from '@/layouts/account';
import { DashboardLayout } from '@/layouts/dashboard';
import { OnboardingLayout } from '@/layouts/onboarding';
import { SettingsLayout } from '@/layouts/settings';

// Guards
import {
  AuthGuard,
  AuthRedirectGuard,
  OrgGuard,
  SubscriptionGuard,
  OwnerGuard,
} from '@/guards';

// Public pages
import { HomePage } from '@/pages/(public)/home';

// Auth pages
import { EmailVerificationPage } from '@/pages/(auth)/email-verification';
import { ForgotPasswordPage } from '@/pages/(auth)/forgot-password';
import { MagicLinkPage } from '@/pages/(auth)/magic-link';
import { ResetPasswordPage } from '@/pages/(auth)/reset-password';
import { SignInPage } from '@/pages/(auth)/sign-in';
import { SignInCallbackPage } from '@/pages/(auth)/sign-in-callback';
import { SignUpPage } from '@/pages/(auth)/sign-up';

// Not found
import { CustomNotFound } from '@/pages/(not-found)/not-found';

// Account pages (user-level, not org-scoped)
import { AccountPage } from '@/pages/(protected)/(account)/account';
import { AccountNotificationsPage } from '@/pages/(protected)/(account)/notifications';
import { AccountProfilePage } from '@/pages/(protected)/(account)/profile';
import { AccountSecurityPage } from '@/pages/(protected)/(account)/security';

// Dashboard pages
import { AgentDetailsPage } from '@/pages/(protected)/(dashboard)/agent';
import { AgentsPage } from '@/pages/(protected)/(dashboard)/agents';
import { CalendarPage } from '@/pages/(protected)/(dashboard)/calendar';
import { ContactsPage } from '@/pages/(protected)/(dashboard)/contacts';
import { ConversationsPage } from '@/pages/(protected)/(dashboard)/conversations';
import { DashboardPage } from '@/pages/(protected)/(dashboard)/dashboard';
import { LocationsPage } from '@/pages/(protected)/(dashboard)/locations';
import { PaymentsPage } from '@/pages/(protected)/(dashboard)/payments';
import { ResourcesPage } from '@/pages/(protected)/(dashboard)/resources';
import { ReviewsPage } from '@/pages/(protected)/(dashboard)/reviews';
import { SchedulingPage } from '@/pages/(protected)/(dashboard)/scheduling';
import { ServicesPage } from '@/pages/(protected)/(dashboard)/services';
import { StaffPage } from '@/pages/(protected)/(dashboard)/staff';
import { WaitlistPage } from '@/pages/(protected)/(dashboard)/waitlist';

// Onboarding
import { OnboardingPage } from '@/pages/(protected)/(onboarding)/onboarding';

// Organizations
import { OrganizationsPage } from '@/pages/(protected)/(organizations)/organizations';

// Settings
import { ApiKeysPage } from '@/pages/(protected)/(settings)/api-keys';
import { BillingPage } from '@/pages/(protected)/(settings)/billing';
import { BrandingPage } from '@/pages/(protected)/(settings)/branding';
import { IntegrationsPage } from '@/pages/(protected)/(settings)/integrations';
import { MembersPage } from '@/pages/(protected)/(settings)/members';
import { NotificationsPage } from '@/pages/(protected)/(settings)/notifications';
import { SettingsPage } from '@/pages/(protected)/(settings)/settings';
import { WebhooksPage } from '@/pages/(protected)/(settings)/webhooks';

import { Route, Routes } from 'react-router';

export const App = () => {
  return (
    <AppProviders>
      <Routes>
        {/* ==================== PUBLIC ROUTES ==================== */}
        <Route index path="/" element={<HomePage />} />

        {/* Auth routes - redirect if already logged in */}
        <Route path="sign-in">
          <Route
            index
            element={
              <AuthRedirectGuard>
                <SignInPage />
              </AuthRedirectGuard>
            }
          />
          <Route
            path="callback/:provider"
            element={
              <AuthRedirectGuard>
                <SignInCallbackPage />
              </AuthRedirectGuard>
            }
          />
        </Route>

        <Route
          path="sign-up"
          element={
            <AuthRedirectGuard>
              <SignUpPage />
            </AuthRedirectGuard>
          }
        />

        <Route
          path="email-verification"
          element={
            <AuthRedirectGuard>
              <EmailVerificationPage />
            </AuthRedirectGuard>
          }
        />

        <Route
          path="forgot-password"
          element={
            <AuthRedirectGuard>
              <ForgotPasswordPage />
            </AuthRedirectGuard>
          }
        />
        <Route
          path="reset-password"
          element={
            <AuthRedirectGuard>
              <ResetPasswordPage />
            </AuthRedirectGuard>
          }
        />
        <Route
          path="magic-link"
          element={
            <AuthRedirectGuard>
              <MagicLinkPage />
            </AuthRedirectGuard>
          }
        />

        {/* ==================== PROTECTED ROUTES ==================== */}
        <Route element={<AuthGuard />}>
          {/* Organization selection (no org required yet) */}
          <Route path="organizations">
            <Route index element={<OrganizationsPage />} />
          </Route>

          {/* User account (not org-scoped) */}
          <Route path="account" element={<AccountLayout />}>
            <Route index element={<AccountPage />} />
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="security" element={<AccountSecurityPage />} />
            <Route
              path="notifications"
              element={<AccountNotificationsPage />}
            />
          </Route>

          {/* Org-scoped routes */}
          <Route path=":organization" element={<OrgGuard />}>
            {/* Onboarding - no subscription check needed */}
            <Route path="onboarding" element={<OnboardingLayout />}>
              <Route index element={<OnboardingPage />} />
            </Route>

            {/* Dashboard - basic features available to all plans */}
            <Route path="dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="contacts" element={<ContactsPage />} />
              <Route path="conversations" element={<ConversationsPage />} />
              <Route path="services" element={<ServicesPage />} />
              <Route path="resources" element={<ResourcesPage />} />
              <Route path="locations" element={<LocationsPage />} />

              {/* Premium features - require Pro plan */}
              <Route
                element={<SubscriptionGuard requiredPlan="pro" />}
              >
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="scheduling" element={<SchedulingPage />} />
                <Route path="payments" element={<PaymentsPage />} />
                <Route path="agents" element={<AgentsPage />} />
                <Route
                  path="agents/:agentId"
                  element={<AgentDetailsPage />}
                />
                <Route path="reviews" element={<ReviewsPage />} />
                <Route path="staff" element={<StaffPage />} />
                <Route path="waitlist" element={<WaitlistPage />} />
              </Route>
            </Route>

            {/* Settings - org owners/admins only for some pages */}
            <Route path="settings" element={<SettingsLayout />}>
              <Route index element={<SettingsPage />} />
              <Route path="branding" element={<BrandingPage />} />

              {/* Billing - owner only */}
              <Route element={<OwnerGuard />}>
                <Route path="billing" element={<BillingPage />} />
              </Route>

              {/* Members - admin or owner */}
              <Route
                path="members"
                element={
                  <SubscriptionGuard requiredPlan="basic">
                    <MembersPage />
                  </SubscriptionGuard>
                }
              />
              <Route path="api-keys" element={<ApiKeysPage />} />
              <Route path="integrations" element={<IntegrationsPage />} />
              <Route
                path="notifications"
                element={<NotificationsPage />}
              />
              <Route path="webhooks" element={<WebhooksPage />} />
            </Route>
          </Route>
        </Route>

        {/* ==================== 404 ==================== */}
        <Route path="*" element={<CustomNotFound />} />
      </Routes>
    </AppProviders>
  );
};
