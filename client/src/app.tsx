import { SessionProvider } from "@/contexts/session-context";
import { OrganizationGuard } from "@/helpers/guards/organization";
import { ProtectedRouteGuard } from "@/helpers/guards/protected";
import { Providers } from "@/helpers/providers";
import { AccountLayout } from "@/layouts/account";
import { DashboardLayout } from "@/layouts/dashboard";
import { OnboardingLayout } from "@/layouts/onboarding";
import { SettingsLayout } from "@/layouts/settings";
import { SubscribeLayout } from "@/layouts/subscribe";
import { EmailVerificationPage } from "@/pages/(auth)/email-verification";
import { ForgotPasswordPage } from "@/pages/(auth)/forgot-password";
import { MagicLinkPage } from "@/pages/(auth)/magic-link";
import { ResetPasswordPage } from "@/pages/(auth)/reset-password";
import { SignInPage } from "@/pages/(auth)/sign-in";
import { SignInCallbackPage } from "@/pages/(auth)/sign-in-callback";
import { SignUpPage } from "@/pages/(auth)/sign-up";
import { CustomNotFound } from "@/pages/(not-found)/not-found";
import { AccountPage } from "@/pages/(protected)/(account)/account";
import { AccountNotificationsPage } from "@/pages/(protected)/(account)/notifications";
import { AccountProfilePage } from "@/pages/(protected)/(account)/profile";
import { AccountSecurityPage } from "@/pages/(protected)/(account)/security";
import { AgentDetailsPage } from "@/pages/(protected)/(dashboard)/agent";
import { AgentsPage } from "@/pages/(protected)/(dashboard)/agents";
import { CalendarPage } from "@/pages/(protected)/(dashboard)/calendar";
import { ContactsPage } from "@/pages/(protected)/(dashboard)/contacts";
import { ConversationsPage } from "@/pages/(protected)/(dashboard)/conversations";
import { DashboardPage } from "@/pages/(protected)/(dashboard)/dashboard";
import { LocationsPage } from "@/pages/(protected)/(dashboard)/locations";
import { PaymentsPage } from "@/pages/(protected)/(dashboard)/payments";
import { ResourcesPage } from "@/pages/(protected)/(dashboard)/resources";
import { ReviewsPage } from "@/pages/(protected)/(dashboard)/reviews";
import { SchedulingPage } from "@/pages/(protected)/(dashboard)/scheduling";
import { ServicesPage } from "@/pages/(protected)/(dashboard)/services";
import { StaffPage } from "@/pages/(protected)/(dashboard)/staff";
import { WaitlistPage } from "@/pages/(protected)/(dashboard)/waitlist";
import { OnboardingPage } from "@/pages/(protected)/(onboarding)/onboarding";
import { OrganizationsPage } from "@/pages/(protected)/(organizations)/organizations";
import { ApiKeysPage } from "@/pages/(protected)/(settings)/api-keys";
import { BillingPage } from "@/pages/(protected)/(settings)/billing";
import { BrandingPage } from "@/pages/(protected)/(settings)/branding";
import { IntegrationsPage } from "@/pages/(protected)/(settings)/integrations";
import { MembersPage } from "@/pages/(protected)/(settings)/members";
import { NotificationsPage } from "@/pages/(protected)/(settings)/notifications";
import { SettingsPage } from "@/pages/(protected)/(settings)/settings";
import { WebhooksPage } from "@/pages/(protected)/(settings)/webhooks";
import { SubscribePage } from "@/pages/(protected)/(subscribe)/subscribe";
import { HomePage } from "@/pages/(public)/home";
import { Route, Routes } from "react-router";

export const App = () => {
  return (
    <Providers>
      <SessionProvider>
        <Routes>
          <Route index path="/" element={<HomePage />} />

          <Route path="sign-in">
            <Route index element={<SignInPage />} />
            <Route path="callback/:provider" element={<SignInCallbackPage />} />
          </Route>

          <Route path="sign-up" element={<SignUpPage />} />
          <Route
            path="email-verification"
            element={<EmailVerificationPage />}
          />

          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="magic-link" element={<MagicLinkPage />} />

          <Route element={<ProtectedRouteGuard />}>
            <Route path=":organization-slug" element={<OrganizationGuard />}>
              <Route path="onboarding" element={<OnboardingLayout />}>
                <Route index element={<OnboardingPage />} />
              </Route>

              <Route path="subscribe" element={<SubscribeLayout />}>
                <Route index element={<SubscribePage />} />
              </Route>

              <Route path="dashboard" element={<DashboardLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="scheduling" element={<SchedulingPage />} />
                <Route path="conversations" element={<ConversationsPage />} />
                <Route path="payments" element={<PaymentsPage />} />
                <Route path="services" element={<ServicesPage />} />
                <Route path="resources" element={<ResourcesPage />} />
                <Route path="locations" element={<LocationsPage />} />
                <Route path="contacts" element={<ContactsPage />} />
                <Route path="agents" element={<AgentsPage />} />
                <Route path="agents/:agentId" element={<AgentDetailsPage />} />
                <Route path="reviews" element={<ReviewsPage />} />
                <Route path="staff" element={<StaffPage />} />
                <Route path="waitlist" element={<WaitlistPage />} />
              </Route>

              <Route path="settings" element={<SettingsLayout />}>
                <Route index element={<SettingsPage />} />
                <Route path="branding" element={<BrandingPage />} />
                <Route path="billing" element={<BillingPage />} />
                <Route path="members" element={<MembersPage />} />
                <Route path="api-keys" element={<ApiKeysPage />} />
                <Route path="integrations" element={<IntegrationsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="webhooks" element={<WebhooksPage />} />
              </Route>
            </Route>

            <Route path="organizations">
              <Route index element={<OrganizationsPage />} />
            </Route>

            <Route path="account" element={<AccountLayout />}>
              <Route index element={<AccountPage />} />
              <Route path="profile" element={<AccountProfilePage />} />
              <Route path="security" element={<AccountSecurityPage />} />
              <Route
                path="notifications"
                element={<AccountNotificationsPage />}
              />
            </Route>
          </Route>

          <Route path="*" element={<CustomNotFound />} />
        </Routes>
      </SessionProvider>
    </Providers>
  );
};
