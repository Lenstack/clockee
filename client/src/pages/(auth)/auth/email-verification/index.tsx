import { EmailVerificationForm } from "@/forms/auth/email-verification-form";

export const EmailVerificationPage = () => {
  const handleResend = () => {};
  return (
    <div>
      <EmailVerificationForm email={"email"} onResend={handleResend} />
    </div>
  );
};
