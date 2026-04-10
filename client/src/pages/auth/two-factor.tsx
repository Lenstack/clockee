/**
 * Two-Factor Authentication Page
 * 
 * Phase 2: Two-factor verification page
 * Allows users to verify their identity with a 6-digit code
 */

import { AppLogo } from '@/components/business/app-logo';
import { TwoFactorVerifyForm } from '@/forms/auth/two-factor-verify-form';
import { Link, useNavigate } from 'react-router';
import { PUBLIC_ROUTES } from '@/constants/routes';

export const TwoFactorPage = () => {
  const navigate = useNavigate();

  const handleSuccess = () => {
    // Redirect to dashboard after successful 2FA verification
    navigate('/dashboard');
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

          <div>
            <h1 className="mb-1 mt-4 text-xl font-semibold">
              Two-Factor Authentication
            </h1>
            <p className="text-sm text-muted-foreground">
              Enter the 6-digit code from your authenticator app to verify your
              identity.
            </p>
          </div>

          <div className="space-y-6">
            <TwoFactorVerifyForm onSuccess={handleSuccess} isEnabling={false} />
          </div>
        </div>

        <div className="border-t px-8 py-4 text-center">
          <p className="text-sm text-muted-foreground">
            Lost access to your authenticator app?{' '}
            <Link
              to={PUBLIC_ROUTES.SIGN_IN}
              className="text-muted-foreground font-medium hover:underline"
            >
              Contact support
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};
