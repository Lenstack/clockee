/**
 * Dashboard Layout
 * 
 * Main dashboard layout with sidebar and header.
 * Phase 1: Placeholder implementation - sidebar region present, navigation mocked
 * 
 * TODO: Connect to real org context and providers in Phase 3
 */

import { Outlet } from 'react-router';
import { AppHeader } from '@/components/business/app-header';
import { AppSidebar } from '@/components/business/app-sidebar';

// TODO: Move to constants/routes.ts
const DASHBOARD_NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: 'chart' },
  { label: 'Agents', href: '/agents', icon: 'bot' },
  { label: 'Conversations', href: '/conversations', icon: 'message' },
  { label: 'Calendar', href: '/calendar', icon: 'calendar' },
  { label: 'Scheduling', href: '/scheduling', icon: 'clock' },
  { label: 'Services', href: '/services', icon: 'platter' },
  { label: 'Customers', href: '/customers', icon: 'users' },
  { label: 'Payments', href: '/payments', icon: 'coins' },
  { label: 'Locations', href: '/locations', icon: 'map' },
  { label: 'Resources', href: '/resources', icon: 'blocks' },
  { label: 'Reviews', href: '/reviews', icon: 'star' },
  { label: 'Staff', href: '/staff', icon: 'shirt' },
  { label: 'Waitlist', href: '/waitlist', icon: 'list' },
  { label: 'Settings', href: '/settings', icon: 'cog' },
];

export const DashboardLayout = () => {
  // TODO: Get orgId from current-org-context in Phase 2
  // TODO: Wrap with SubscriptionProvider and FeatureGateProvider in Phase 3
  
  return (
    <div className="min-h-screen">
      {/* TODO: Add OrgSwitcher as child when context is ready */}
      <AppHeader notifications credits>
        {/* TODO: Add <OrgSwitcher /> here in Phase 6 */}
      </AppHeader>
      <div className="relative flex min-h-screen">
        {/* TODO: Pass real sidebar items from routes config */}
        <AppSidebar sidebarItems={DASHBOARD_NAV_ITEMS} />
        <main className="flex-1 pt-16 transition-all duration-300 pl-16 md:pl-16 lg:pl-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
