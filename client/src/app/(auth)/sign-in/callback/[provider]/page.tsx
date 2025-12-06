"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthClient } from "@/lib/auth";
import { toast } from "sonner";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";

export default function CallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signInSocialCallback } = useAuthClient();

  useEffect(() => {
    const provider = searchParams.get("provider") || "google" || "discord";
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    if (error || !code) {
      toast.error("Login failed");
      router.replace(PUBLIC_ROUTES.SIGN_IN);
      return;
    }

    toast.loading("Completing login...");

    signInSocialCallback(provider, { code, state: state || "", error: "" })
      .then((res) => {
        if (res.access_token) {
          toast.success("Welcome to Clockee!");
          router.replace(PRIVATE_ROUTES.ORGS);
        } else {
          throw new Error("No tokens received");
        }
      })
      .catch((err) => {
        console.error(err);
        toast.error("Login failed");
        router.replace(PUBLIC_ROUTES.SIGN_IN);
      });
  }, [searchParams, router, signInSocialCallback]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto" />
        <p className="mt-4 text-lg">Completing your login...</p>
      </div>
    </div>
  );
}
