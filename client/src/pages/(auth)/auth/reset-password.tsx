/**
 * Reset Password Page
 * 
 * Phase 2: Migrated from /old/src/pages/(auth)/reset-password.tsx
 * Allows users to reset their password with a valid token
 */

import { AppLogo } from '@/components/business/app-logo';
import { ResetPasswordForm } from '@/forms/auth/reset-password-form';
import { Link, useSearchParams } from 'react-router';
import { PUBLIC_ROUTES } from '@/constants/routes';

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const isInvalidToken = !token;

  const handleSuccess = () => {
    // Navigate to sign in after successful reset
    window.location.href = PUBLIC_ROUTES.SIGN_IN;
  };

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

          {isInvalidToken ? (
            <div>
              <h1 className="mb-1 mt-4 font-semibold text-destructive">
                Invalid Reset Link
              </h1>
              <p className="text-sm text-muted-foreground">
                This password reset link is invalid or has expired. Please
                request a new one.
              </p>
              <div className="mt-4">
                <Link
                  to={PUBLIC_ROUTES.FORGOT_PASSWORD}
                  className="text-sm text-muted-foreground font-medium hover:underline"
                >
                  Request new reset link
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h1 className="mb-1 mt-4 text-xl font-semibold">
                  Reset Password
                </h1>
                <p className="text-sm text-muted-foreground">
                  Enter your new password below.
                </p>
              </div>

              <div className="space-y-6">
                <ResetPasswordForm token={token} onSuccess={handleSuccess} />
              </div>
            </>
          )}
        </div>

        {!isInvalidToken && (
          <div className="border-t px-8 py-4 text-center">
            <Link
              to={PUBLIC_ROUTES.SIGN_IN}
              className="text-sm text-muted-foreground font-medium hover:underline"
            >
              Remember your password?
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};
