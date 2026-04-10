/**
 * Onboarding Layout
 * 
 * Onboarding flow layout.
 * Wraps content with SubscriptionProvider (no feature gates during onboarding).
 */

import { AppHeader } from '@/components/app-header';
import { OrgSwitcher } from '@/containers/org-switcher';
import { Outlet, useParams } from 'react-router';
import { SubscriptionProvider } from '@/contexts/subscription-context';
import { useCurrentOrgId } from '@/contexts/current-org-context';

export const OnboardingLayout = () => {
  const { organization } = useParams();
  const orgId = useCurrentOrgId();

  // Use orgId from context or URL param
  const activeOrgId = orgId || organization || '';

  return (
    <SubscriptionProvider organizationId={activeOrgId}>
      <div className="min-h-screen">
        <AppHeader notifications credits>
          <OrgSwitcher />
        </AppHeader>
        <main className="pt-24 p-4">
          <Outlet />
        </main>
      </div>
    </SubscriptionProvider>
  );
};
