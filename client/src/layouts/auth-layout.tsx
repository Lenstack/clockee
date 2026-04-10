/**
 * Auth Layout
 * 
 * Phase 2: Layout wrapper for authentication pages
 * Provides centered card layout for sign-in, sign-up, etc.
 */

import { Outlet } from 'react-router';

export const AuthLayout = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Outlet />
    </div>
  );
};
