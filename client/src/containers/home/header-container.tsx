/**
 * Header Container
 * 
 * Phase 3: Migrated from old/src/containers/home/header.tsx
 * Landing page header component
 * 
 * TODO: Update with real navigation and auth state
 */

import { Button } from '@/components/ui/button';
import { AppLogo } from '@/components/business/app-logo';
import { Link } from 'react-router';

/**
 * Header container component
 * 
 * Displays navigation header for landing page
 */
export const HeaderContainer = () => {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between px-6">
        <div className="flex items-center gap-2">
          <AppLogo className="h-8 w-8" />
          <span className="text-xl font-semibold">Clockee</span>
        </div>
        <nav className="hidden md:flex items-center gap-6">
          <Link to="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Features
          </Link>
          <Link to="#pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Pricing
          </Link>
          <Link to="#about" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            About
          </Link>
        </nav>
        <div className="flex items-center gap-4">
          <Button variant="ghost" asChild>
            <Link to="/auth/sign-in">Sign In</Link>
          </Button>
          <Button asChild>
            <Link to="/auth/sign-up">Get Started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
};
