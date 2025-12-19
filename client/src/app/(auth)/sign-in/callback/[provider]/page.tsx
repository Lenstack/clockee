"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams, useParams } from "next/navigation";
import { signInSocialCallbackAction } from "@/actions/auth-actions";
import { toast } from "sonner";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";

export default function CallbackPage() {
  const router = useRouter();

  // 1. Get the 'code' and 'error' from the Query String (?code=xyz)
  const searchParams = useSearchParams();

  // 2. Get the 'provider' from the URL Path (/callback/discord)
  const params = useParams();

  const hasExecuted = useRef(false);

  useEffect(() => {
    if (hasExecuted.current) return;

    // Handle provider being an array (rare, but possible in catch-all routes)
    const rawProvider = params?.provider;
    const provider = Array.isArray(rawProvider) ? rawProvider[0] : rawProvider;

    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    if (error) {
      toast.error("Login provider rejected the request");
      router.replace(PUBLIC_ROUTES.SIGN_IN);
      return;
    }

    if (!code || !provider) {
      if (!code) toast.error("No authorization code received");
      if (!provider) toast.error("Unknown authentication provider");
      router.replace(PUBLIC_ROUTES.SIGN_IN);
      return;
    }

    hasExecuted.current = true;
    const toastId = toast.loading(`Connecting to ${provider}...`);

    signInSocialCallbackAction(provider, {
      code,
      state: state || "",
      error: "",
    })
      .then((res) => {
        if (res?.data?.access_token) {
          toast.success("Welcome to Clockee!", { id: toastId });
          router.replace(PRIVATE_ROUTES.ORGS);
        } else {
          throw new Error("No tokens received");
        }
      })
      .catch((err) => {
        console.error(err);
        hasExecuted.current = false;
        toast.error("Login failed", { id: toastId });
        router.replace(PUBLIC_ROUTES.SIGN_IN);
      });
  }, [searchParams, params, router, signInSocialCallbackAction]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto" />
        <p className="mt-4 text-lg">Completing your login...</p>
      </div>
    </div>
  );
}
