import { EmailVerificationForm } from "@/forms/auth/email-verification-form";
import { useLocation, useNavigate } from "react-router";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useSendEmailVerification } from "@/hooks/use-auth";
import { Link } from "react-router";

export const EmailVerificationPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { mutate: resendVerification } = useSendEmailVerification();

  const email = (location.state as { email?: string })?.email;

  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get("token");

  const handleResend = () => {
    if (!email) {
      navigate(PUBLIC_ROUTES.SIGN_UP, {
        state: { message: "Please sign up to receive a verification code." },
      });
      return;
    }

    resendVerification({ email });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Verify your email
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter the verification code we sent to your email address.
        </p>
      </div>
      <EmailVerificationForm email={email} onResend={handleResend} />
      {token && (
        <p className="text-sm text-muted-foreground text-center">
          Verification code detected from URL. You can submit the form to
          verify.
        </p>
      )}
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
