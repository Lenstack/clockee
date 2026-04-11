/**
 * Sign Up Page
 * 
 * Phase 2: Migrated from /old/src/pages/(auth)/sign-up.tsx
 * Provides account creation with credentials and social options
 */

import { AppLogo } from '@/components/business/app-logo';
import { SignUpForm } from '@/forms/auth/sign-up-form';
import { SocialForm } from '@/forms/auth/social-form';
import { Link } from 'react-router';
import { PUBLIC_ROUTES } from '@/constants/routes';

export const SignUpPage = () => {
  return (
    <section className="w-full max-w-sm">
      <div className="bg-card rounded-[calc(var(--radius)+.125rem)] border p-0.5 shadow-md dark:[--color-muted:var(--color-zinc-900)]">
        <div className="p-8 pb-6 space-y-8">
          <div>
            <Link
              to={PUBLIC_ROUTES.HOME}
              aria-label="home"
              className="flex items-center space-x-2"
            >
              <AppLogo size={40} />
            </Link>
          </div>

          <div>
            <h1 className="mb-1 mt-4 text-xl font-semibold">
              Create an account
            </h1>
            <p className="text-sm text-muted-foreground">
              Sign up to get started with Clockee
            </p>
          </div>

          <div className="space-y-6">
            <SignUpForm />
          </div>
        </div>
        <div className="my-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <hr className="border-dashed" />
          <span className="text-muted-foreground text-xs">
            Or continue With
          </span>
          <hr className="border-dashed" />
        </div>
        <div className="bg-muted rounded-(--radius) border p-3">
          <SocialForm />
        </div>
      </div>
    </section>
  );
};
