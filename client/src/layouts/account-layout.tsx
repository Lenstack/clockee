/**
 * Account Layout
 * 
 * Account page layout with profile navigation sidebar.
 * Phase 1: Placeholder implementation - nav structure present, mocked
 * 
 * TODO: Connect to auth context in Phase 2
 */

import { Outlet } from 'react-router';
import { AppHeader } from '@/components/business/app-header';
import { AppSidebar } from '@/components/business/app-sidebar';

// TODO: Move to constants/routes.ts
const ACCOUNT_NAV_ITEMS = [
  { label: 'General', href: '/account', icon: 'wrench' },
  { label: 'Profile', href: '/account/profile', icon: 'user' },
  { label: 'Security', href: '/account/security', icon: 'shield' },
  { label: 'Notifications', href: '/account/notifications', icon: 'bell' },
];

export const AccountLayout = () => {
  // TODO: Get user from auth store in Phase 2
  
  return (
    <div className="min-h-screen">
      {/* TODO: Simplify header for account pages */}
      <AppHeader />
      <div className="relative flex min-h-screen">
        {/* TODO: Pass real sidebar items from routes config */}
        <AppSidebar sidebarItems={ACCOUNT_NAV_ITEMS} />
        <main className="flex-1 pt-16 transition-all duration-300 pl-16 md:pl-16 lg:pl-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
