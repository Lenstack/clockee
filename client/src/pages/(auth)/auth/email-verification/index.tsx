import { PUBLIC_ROUTES } from "@/constants/routes";
import { EmailVerificationForm } from "@/forms/auth/email-verification-form";
import { Link } from "react-router";

export const EmailVerificationPage = () => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Enter verification code
        </h1>
        <p className="text-sm text-muted-foreground">
          We've sent a verification code to your email address. Enter the code
          to verify your email.
        </p>
      </div>
      <EmailVerificationForm />
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Didn't receive the code?
          <Link
            to={PUBLIC_ROUTES.SEND_EMAIL_VERIFICATION}
            className="underline underline-offset-4 hover:text-primary ml-1"
          >
            Request new code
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
