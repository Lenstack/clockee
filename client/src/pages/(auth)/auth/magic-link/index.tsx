import { MagicLinkForm } from "@/forms/auth/magic-link-form";

export const MagicLinkPage = () => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Ready to schedule something great?!
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter your email and we'll send you a magic link to sign in to your
          account and start scheduling your meetings in seconds.
        </p>
      </div>
      <MagicLinkForm />
    </div>
  );
};
