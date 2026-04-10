import { AppLogo } from "@/components/app-logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { createServerApi } from "@/lib/api";
import { Link, useSearchParams } from "react-router";
import Logo from "@/assets/logo.svg";
import { useState } from "react";
import { toast } from "sonner";

export const EmailVerificationPage = () => {
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") || "";
  const token = searchParams.get("token");
  const [verificationCode, setVerificationCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !verificationCode) {
      toast.error("Please enter the verification code");
      return;
    }

    setIsLoading(true);
    try {
      const api = await createServerApi("public");
      const response = await api.authentication.VerifyEmail({
        token: verificationCode,
      });
      if (response.code === 200) {
        setIsVerified(true);
        toast.success("Email verified successfully!");
      } else {
        toast.error(response.message);
      }
    } catch (error) {
      toast.error("Verification failed: " + String(error));
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!email) {
      toast.error("No email provided");
      return;
    }

    setIsLoading(true);
    try {
      const api = await createServerApi("public");
      const response = await api.authentication.SendEmailVerification({
        email,
      });
      if (response.code === 200) {
        toast.success("Verification code sent!");
      } else {
        toast.error(response.message);
      }
    } catch (error) {
      toast.error("Failed to resend code: " + String(error));
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="flex min-h-screen bg-zinc-50 px-4 py-16 md:py-32 dark:bg-transparent">
      <div className="m-auto w-full max-w-md">
        <div className="mb-8">
          <Link
            to={PUBLIC_ROUTES.HOME}
            aria-label="home"
            className="flex items-center space-x-2"
          >
            <AppLogo src={Logo} alt="logo" />
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {isVerified ? "Email Verified!" : "Verify Your Email"}
            </CardTitle>
            <CardDescription>
              {isVerified
                ? "Your email has been verified. You can now sign in to your account."
                : email
                  ? `We've sent a verification code to ${email}`
                  : "Please enter the verification code sent to your email"}
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-col gap-4">
            {isVerified ? (
              <Button asChild className="w-full">
                <Link to={PUBLIC_ROUTES.SIGN_IN}>Sign In</Link>
              </Button>
            ) : (
              <form onSubmit={handleVerify} className="w-full space-y-4">
                <Input
                  type="text"
                  placeholder="Enter verification code"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  className="text-center text-lg tracking-widest"
                  maxLength={6}
                />
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Verifying..." : "Verify Email"}
                </Button>
              </form>
            )}
            {!isVerified && (
              <div className="flex w-full justify-between text-sm">
                <Link
                  to={PUBLIC_ROUTES.SIGN_IN}
                  className="text-muted-foreground hover:underline"
                >
                  Back to sign in
                </Link>
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={isLoading}
                  className="text-primary hover:underline disabled:opacity-50"
                >
                  Resend code
                </button>
              </div>
            )}
          </CardFooter>
        </Card>
      </div>
    </section>
  );
};
