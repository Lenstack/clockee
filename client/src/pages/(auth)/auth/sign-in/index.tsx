import { SocialSignInButtons } from "@/components/custom/social-signin-buttons";
import { Separator } from "@/components/ui/separator";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { CredentialsForm } from "@/forms/auth/credentials-form";
import { Link } from "react-router";

export const SignInPage = () => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Nice seeing you again!
        </h1>
        <p className="text-sm text-muted-foreground">
          Can't wait to see what you're scheduling today
        </p>
      </div>
      <CredentialsForm />
      <Separator />
      <SocialSignInButtons />
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Don't have an account?
          <Link
            to={PUBLIC_ROUTES.SIGN_UP}
            className="underline underline-offset-4 hover:text-primary ml-1"
          >
            Sign up
          </Link>
        </p>
        <p className="text-sm text-muted-foreground">
          Prefer to sign in with a magic link?
          <Link
            to={PUBLIC_ROUTES.MAGIC_LINK}
            className="underline underline-offset-4 hover:text-primary ml-1"
          >
            Let's go
          </Link>
        </p>
      </div>
    </div>
  );
};
