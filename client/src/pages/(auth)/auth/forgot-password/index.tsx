import { ForgotPasswordForm } from "@/forms/auth/forgot-password-form";
import { Link } from "react-router";
import { PUBLIC_ROUTES } from "@/constants/routes";

export const ForgotPasswordPage = () => {
  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Forgot your password?
        </h1>
        <p className="text-sm text-muted-foreground">
          No worries! Enter your email address and we'll send you a link to
          reset your password.
        </p>
      </div>
      <ForgotPasswordForm />
      <div className="text-center text-sm">
        <Link
          to={PUBLIC_ROUTES.SIGN_IN}
          className="text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
};
