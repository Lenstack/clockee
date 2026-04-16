import { PUBLIC_ROUTES } from "@/constants/routes";
import { SignUpForm } from "@/forms/auth/sign-up-form";
import { Link } from "react-router";

export const SignUpPage = () => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Ready to schedule something great?!
        </h1>
        <p className="text-sm text-muted-foreground">
          Sign up for schedule management and start scheduling your meetings in
          seconds.
        </p>
      </div>
      <SignUpForm />
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          You already have an account?
          <Link
            to={PUBLIC_ROUTES.SIGN_IN}
            className="underline underline-offset-4 hover:text-primary ml-1"
          >
            Sign in
          </Link>
        </p>
        <p className="text-sm text-muted-foreground">
          Already signed up, but didn't receive a verification email?
          <Link
            to={PUBLIC_ROUTES.EMAIL_VERIFICATION}
            className="underline underline-offset-4 hover:text-primary ml-1"
          >
            Verify email
          </Link>
        </p>
      </div>
    </div>
  );
};
