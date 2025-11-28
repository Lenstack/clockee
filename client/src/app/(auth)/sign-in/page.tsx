import { PUBLIC_ROUTES } from "@/constants/routes";
import { CredentialSignInForm } from "@/forms/credential-sign-in";
import { MagicLinkSignInForm } from "@/forms/magic-link-sign-in";
import { SocialSignInForm } from "@/forms/social-sign-in";
import Image from "next/image";
import Link from "next/link";

export default function SignInPage() {
  return (
    <section className="flex min-h-screen bg-zinc-50 px-4 py-16 md:py-32 dark:bg-transparent">
      <div className="bg-card m-auto h-fit w-full max-w-sm rounded-[calc(var(--radius)+.125rem)] border p-0.5 shadow-md dark:[--color-muted:var(--color-zinc-900)]">
        <div className="p-8 pb-6 space-y-8">
          <div>
            <Link href={PUBLIC_ROUTES.HOME} aria-label="go home">
              <Image
                className="h-4 w-fit dark:invert"
                src="https://html.tailus.io/blocks/customers/column.svg"
                alt="Logo"
                width={32}
                height={32}
              />
            </Link>
          </div>

          <div>
            <h1 className="mb-1 mt-4 text-xl font-semibold">Sign In</h1>
            <p className="text-sm">Welcome back! Sign in to continue</p>
          </div>

          <div className="space-y-6">
            <CredentialSignInForm />
          </div>
        </div>
        <div className="my-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <hr className="border-dashed" />
          <span className="text-muted-foreground text-xs">
            Or continue With
          </span>
          <hr className="border-dashed" />
        </div>
        <div className="bg-muted rounded-(--radius) border p-3">
          <SocialSignInForm />
        </div>
      </div>
    </section>
  );
}
