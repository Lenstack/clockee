import { ResetPasswordForm } from "@/forms/auth/reset-password-form";
import { useParams, useNavigate, Link } from "react-router";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useEffect, useState } from "react";

export const ResetPasswordPage = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [isValidToken, setIsValidToken] = useState(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tokenFromQuery = urlParams.get("token") || token;

    if (!tokenFromQuery) {
      navigate(`${PUBLIC_ROUTES.FORGOT_PASSWORD}?error=missing_token`, {
        replace: true,
      });
      return;
    }

    setIsValidToken(true);
  }, [token, navigate]);

  if (!isValidToken) {
    return (
      <div className="space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            Invalid Reset Link
          </h1>
          <p className="text-sm text-muted-foreground">
            This password reset link is invalid or has expired.
          </p>
        </div>
      </div>
    );
  }

  const urlParams = new URLSearchParams(window.location.search);
  const resetToken = urlParams.get("token") || token || "";

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Reset your password
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter your new password below.
        </p>
      </div>
      <ResetPasswordForm token={resetToken} />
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
