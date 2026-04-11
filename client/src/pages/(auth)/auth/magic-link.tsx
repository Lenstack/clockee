/**
 * Magic Link Page
 *
 * Phase 2: Magic link authentication page
 * Allows users to sign in with a link sent to their email
 */

import { AppLogo } from "@/components/business/app-logo";
import { MagicLinkForm } from "@/forms/auth/magic-link-form";
import { Link } from "react-router";
import { PUBLIC_ROUTES } from "@/constants/routes";

export const MagicLinkPage = () => {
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
              Sign in with Magic Link
            </h1>
            <p className="text-sm text-muted-foreground">
              Enter your email address and we&apos;ll send you a link to sign in
              without a password.
            </p>
          </div>

          <div className="space-y-6">
            <MagicLinkForm />
          </div>
        </div>

        <div className="border-t px-8 py-4 text-center">
          <Link
            to={PUBLIC_ROUTES.SIGN_IN}
            className="text-sm text-muted-foreground font-medium hover:underline"
          >
            Sign in with password instead
          </Link>
        </div>
      </div>
    </section>
  );
};
