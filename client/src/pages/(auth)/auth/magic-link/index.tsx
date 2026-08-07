import { PUBLIC_ROUTES } from "@/constants/routes";
import { MagicLinkForm } from "@/forms/auth/magic-link-form";
import { Link } from "react-router";

export const MagicLinkPage = () => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Ready to schedule something great?!
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter your email and we'll send you a magic link to sign in to your
          account and start scheduling your meetings in seconds.
        </p>
      </div>
      <MagicLinkForm />
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Prefer with credentials?
          <Link
            to={PUBLIC_ROUTES.SIGN_IN}
            className="underline underline-offset-4 hover:text-primary ml-1"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
