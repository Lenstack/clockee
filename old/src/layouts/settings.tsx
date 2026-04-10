/**
 * Settings Layout
 * 
 * Settings page layout with sidebar navigation.
 * Wraps content with SubscriptionProvider and FeatureGateProvider.
 */

import { AppHeader } from '@/components/app-header';
import { AppSidebar } from '@/components/app-sidebar';
import { OrgSwitcher } from '@/containers/org-switcher';
import {
  ArrowLeft,
  Bell,
  CreditCard,
  Key,
  Palette,
  Puzzle,
  Settings,
  Users,
  Webhook,
} from 'lucide-react';
import { Outlet, useParams } from 'react-router';
import { SubscriptionProvider } from '@/contexts/subscription-context';
import { FeatureGateProvider } from '@/contexts/feature-gate-context';
import { useCurrentOrgId } from '@/contexts/current-org-context';

export const SettingsLayout = () => {
  const { organization } = useParams();
  const orgId = useCurrentOrgId();

  // Use orgId from context or URL param
  const activeOrgId = orgId || organization || '';

  const sidebarItems = [
    {
      label: 'Go Back',
      href: `/${organization}/dashboard`,
      icon: <ArrowLeft className="w-5 h-5" />,
    },
    {
      label: 'General',
      href: `/${organization}/settings`,
      icon: <Settings className="w-5 h-5" />,
    },
    {
      label: 'Branding',
      href: `/${organization}/settings/branding`,
      icon: <Palette className="w-5 h-5" />,
    },
    {
      label: 'Billing',
      href: `/${organization}/settings/billing`,
      icon: <CreditCard className="w-5 h-5" />,
    },
    {
      label: 'Members',
      href: `/${organization}/settings/members`,
      icon: <Users className="w-5 h-5" />,
    },
    {
      label: 'API Keys',
      href: `/${organization}/settings/api-keys`,
      icon: <Key className="w-5 h-5" />,
    },
    {
      label: 'Integrations',
      href: `/${organization}/settings/integrations`,
      icon: <Puzzle className="w-5 h-5" />,
    },
    {
      label: 'Notifications',
      href: `/${organization}/settings/notifications`,
      icon: <Bell className="w-5 h-5" />,
    },
    {
      label: 'Webhooks',
      href: `/${organization}/settings/webhooks`,
      icon: <Webhook className="w-5 h-5" />,
    },
  ];

  return (
    <SubscriptionProvider organizationId={activeOrgId}>
      <FeatureGateProvider>
        <div className="min-h-screen">
          <AppHeader notifications credits>
            <OrgSwitcher />
          </AppHeader>
          <div className="relative flex min-h-screen">
            <AppSidebar sidebarItems={sidebarItems} />
            <main className="flex-1 pt-16 transition-all duration-300 pl-16 md:pl-16 lg:pl-16">
              <Outlet />
            </main>
          </div>
        </div>
      </FeatureGateProvider>
    </SubscriptionProvider>
  );
};
