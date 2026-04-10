/**
 * Subscription Guard
 * 
 * Protects routes based on subscription plan requirements.
 * Redirects users with insufficient plans to billing/upgrade page.
 * 
 * Usage:
 *   <Route element={<SubscriptionGuard requiredPlan="pro" />}>
 *     <Route path="calendar" element={<CalendarPage />} />
 *   </Route>
 */

import { Navigate, Outlet, useParams } from 'react-router';
import { useSubscription } from '@/contexts/subscription-context';
import { useCurrentOrg } from '@/contexts/current-org-context';
import { Spinner } from '@/components/ui/spinner';
import type { PlanName } from '@/stores/subscription.store';

interface SubscriptionGuardProps {
  /** Minimum plan required to access route */
  requiredPlan: PlanName;
  /** Redirect URL if plan insufficient (default: billing page) */
  fallbackPath?: string;
  /** Children to render if plan meets requirement */
  children?: React.ReactNode;
}

export const SubscriptionGuard = ({
  requiredPlan,
  fallbackPath,
  children,
}: SubscriptionGuardProps) => {
  const { organization } = useParams<{ organization: string }>();
  const { subscription, isLoading, checkPlan } = useSubscription();
  const { orgId } = useCurrentOrg();

  // Show loading while fetching subscription
  if (isLoading || !subscription) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Check if current plan meets requirement
  const hasRequiredPlan = checkPlan(requiredPlan);

  if (!hasRequiredPlan) {
    // Redirect to fallback or billing page
    const redirectPath =
      fallbackPath || `/${organization ?? orgId}/settings/billing`;
    return <Navigate to={redirectPath} replace />;
  }

  // Plan requirement met - render children or Outlet
  return children ? <>{children}</> : <Outlet />;
};

/**
 * Feature Gate Guard
 * 
 * Protects routes based on feature flag availability.
 * Redirects users if feature is not enabled for their plan.
 * 
 * Usage:
 *   <Route element={<FeatureGuard feature="ai_agents" />}>
 *     <Route path="agents" element={<AgentsPage />} />
 *   </Route>
 */
export const FeatureGuard = ({
  feature,
  fallbackPath,
}: {
  feature: string;
  fallbackPath?: string;
}) => {
  const { organization } = useParams<{ organization: string }>();
  const { subscription, isFeatureEnabled, isLoading } = useSubscription();
  const { orgId } = useCurrentOrg();

  // Show loading while fetching subscription
  if (isLoading || !subscription) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Check if feature is enabled
  const enabled = isFeatureEnabled(feature);

  if (!enabled) {
    // Redirect to fallback or billing page
    const redirectPath =
      fallbackPath || `/${organization ?? orgId}/settings/billing`;
    return <Navigate to={redirectPath} replace />;
  }

  // Feature enabled - render child routes
  return <Outlet />;
};
