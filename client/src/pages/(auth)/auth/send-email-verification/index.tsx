import { PUBLIC_ROUTES } from "@/constants/routes";
import { SendEmailVerificationForm } from "@/forms/auth/send-email-verification-form";
import { Link } from "react-router";

export const SendEmailVerificationPage = () => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Verify your email</h1>
        <p className="text-sm text-muted-foreground">
          Enter your email address and we'll send you a verification code.
        </p>
      </div>
      <SendEmailVerificationForm />
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Already have a code?
          <Link
            to={PUBLIC_ROUTES.EMAIL_VERIFICATION}
            className="underline underline-offset-4 hover:text-primary ml-1"
          >
            Verify email
          </Link>
        </p>
        <p className="text-sm text-muted-foreground">
          Already verified?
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
