/**
 * Sign In Page
 * 
 * Phase 2: Migrated from /old/src/pages/(auth)/sign-in.tsx
 * Provides credentials and social sign in options
 */

import { AppLogo } from '@/components/business/app-logo';
import { CredentialsForm } from '@/forms/auth/credentials-form';
import { SocialForm } from '@/forms/auth/social-form';
import { Link } from 'react-router';
import { PUBLIC_ROUTES } from '@/constants/routes';

export const SignInPage = () => {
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
            <p className="mb-1 mt-4 text-xl font-semibold">Welcome back!</p>
            <Link
              to={PUBLIC_ROUTES.SIGN_UP}
              className="text-sm text-muted-foreground font-medium hover:underline"
            >
              Don&apos;t have an account?
            </Link>
          </div>

          <div className="space-y-6">
            <CredentialsForm />
            <div className="text-center flex justify-between gap-2">
              <Link
                to={PUBLIC_ROUTES.FORGOT_PASSWORD}
                className="text-sm text-muted-foreground font-medium hover:underline"
              >
                Forgot password?
              </Link>
              <Link
                to={PUBLIC_ROUTES.MAGIC_LINK}
                className="text-sm text-muted-foreground font-medium hover:underline"
              >
                Magic Link
              </Link>
            </div>
          </div>
        </div>
        <div className="bg-muted rounded-(--radius) border p-3">
          <SocialForm />
        </div>
      </div>
    </section>
  );
};
