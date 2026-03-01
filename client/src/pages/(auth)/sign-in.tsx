import { AppLogo } from "@/components/app-logo";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { CredentialsForm } from "@/forms/(auth)/credentials";
import { SocialForm } from "@/forms/(auth)/social";
import { Link } from "react-router";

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
              <AppLogo
                src="https://html.tailus.io/blocks/customers/column.svg"
                alt="column"
              />
            </Link>
          </div>

          <div>
            <h1 className="mb-1 mt-4 text-xl font-semibold">Sign In</h1>
            <p className="text-sm">Welcome back! Sign in to continue</p>
          </div>

          <div className="space-y-6">
            <CredentialsForm />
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
