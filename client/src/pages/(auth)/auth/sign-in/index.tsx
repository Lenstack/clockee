import { SocialSignInButtons } from "@/components/custom/social-signin-buttons";
import { CredentialsForm } from "@/forms/auth/credentials-form";

export const SignInPage = () => {
  return (
    <div>
      <CredentialsForm />
      <SocialSignInButtons />
    </div>
  );
};
