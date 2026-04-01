import { AppLogo } from "@/components/app-logo";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { CredentialsForm } from "@/forms/(auth)/credentials";
import { SocialForm } from "@/forms/(auth)/social";
import { Link } from "react-router";
import Logo from "@/assets/logo.svg";

export const SignInPage = () => {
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
            <h1 className="mb-1 mt-4 text-xl font-semibold">Sign In</h1>
            <p className="text-sm">
              Welcome back!
              <Link
                to={PUBLIC_ROUTES.SIGN_UP}
                className="ml-1 text-primary hover:underline"
              >
                Don't have an account?
              </Link>
            </p>
          </div>

          <div className="space-y-6">
            <CredentialsForm />
            <div className="text-center">
              <Link
                to={PUBLIC_ROUTES.FORGOT_PASSWORD}
                className="text-sm text-muted-foreground font-medium hover:underline"
              >
                Forgot password?
              </Link>
            </div>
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
