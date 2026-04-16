import { PUBLIC_ROUTES } from "@/constants/routes";
import { EmailVerificationForm } from "@/forms/auth/email-verification-form";
import { Link } from "react-router";

export const EmailVerificationPage = () => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Still one more step to go!
        </h1>
        <p className="text-sm text-muted-foreground">
          We emailed you the instructions to verify your email address.
        </p>
      </div>
      <EmailVerificationForm />
      <p className="text-sm text-muted-foreground">
        Didn't receive the email?
        <Link
          to={PUBLIC_ROUTES.EMAIL_VERIFICATION}
          className="underline underline-offset-4 hover:text-primary ml-1"
        >
          Resend
        </Link>
      </p>
    </div>
  );
};
