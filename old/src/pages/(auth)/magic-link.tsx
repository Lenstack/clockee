import { AppLogo } from "@/components/app-logo";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { MagicLinkForm } from "@/forms/(auth)/magic-link";
import { Link } from "react-router";
import Logo from "@/assets/logo.svg";

export const MagicLinkPage = () => {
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

          <div>
            <h1 className="mb-1 mt-4 text-xl font-semibold">
              Sign in with Magic Link
            </h1>
            <p className="text-sm text-muted-foreground">
              Enter your email address and we'll send you a magic link to sign
              in.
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
            Sign in with credentials
          </Link>
        </div>
      </div>
    </section>
  );
};
