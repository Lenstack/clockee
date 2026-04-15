import { ResetPasswordForm } from "@/forms/auth/reset-password-form";

export const ResetPasswordPage = () => {
  return (
    <div>
      <ResetPasswordForm token={"resetToken"} />
    </div>
  );
};
