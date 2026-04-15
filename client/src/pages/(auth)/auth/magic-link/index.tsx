import { SocialSignInButtons } from "@/components/custom/social-signin-buttons";
import { Separator } from "@/components/ui/separator";
import { MagicLinkForm } from "@/forms/auth/magic-link-form";

export const MagicLinkPage = () => {
  return (
    <div className="space-y-8">
      <MagicLinkForm />
      <Separator />
      <SocialSignInButtons />
    </div>
  );
};
