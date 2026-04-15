import { SocialSignInButtons } from "@/components/custom/social-signin-buttons";
import { MagicLinkForm } from "@/forms/auth/magic-link-form";

export const MagicLinkPage = () => {
  return (
    <div>
      <MagicLinkForm />
      <SocialSignInButtons />
    </div>
  );
};
