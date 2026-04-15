import { SocialSignInButtons } from "@/components/custom/social-signin-buttons";
import { Separator } from "@/components/ui/separator";
import { CredentialsForm } from "@/forms/auth/credentials-form";

export const SignInPage = () => {
  return (
    <div className="space-y-8">
      <CredentialsForm />
      <Separator />
      <SocialSignInButtons />
    </div>
  );
};
