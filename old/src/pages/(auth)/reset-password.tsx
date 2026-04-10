import { AppLogo } from "@/components/app-logo";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { ResetPasswordForm } from "@/forms/(auth)/reset-password";
import { Link, useSearchParams } from "react-router";
import Logo from "@/assets/logo.svg";

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const isInvalidToken = !token;

  return (
    <section className="flex min-h-screen bg-zinc-50 px-4 py-16 md:py-32 dark:bg-transparent">
      <div className="bg-card m-auto h-fit w-full max-w-sm rounded-[calc(var(--radius)+.125rem)] border p-0.5 shadow-md dark:[--color-muted:var(--color-zinc-900)]">
        <div className="p-8 pb-6 space-y-8">
          <div>
            <Link
              to={PUBLIC_ROUTES.HOME}
              aria-label="home"
              className="flex items-center space-x-2"
            >
              <AppLogo src={Logo} alt="logo" />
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
                <ResetPasswordForm />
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
