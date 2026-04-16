import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useSignInSocialCallback } from "@/hooks/use-auth";
import { useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";

export const SignInCallbackPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { provider } = useParams<{ provider: string }>();
  const hasRedirected = useRef(false);

  const { mutateAsync: signInSocialCallback } = useSignInSocialCallback();

  useEffect(() => {
    if (hasRedirected.current) return;

    const code = searchParams.get("code");
    const state = searchParams.get("state") || "";
    const error = searchParams.get("error") || "";

    if (error) {
      toast.error("Login provider rejected the request", {
        description: error,
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
      hasRedirected.current = true;
      return;
    }

    if (!provider || !code) {
      const errorMsg = !provider
        ? "Unknown authentication provider"
        : "No authorization code received";
      toast.error(errorMsg);
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
      hasRedirected.current = true;
      return;
    }

    hasRedirected.current = true;

    signInSocialCallback({
      provider,
      request: { code, state, error },
    }).catch((err) => {
      console.error("Social callback error:", err);
      toast.error("Failed to complete sign in", {
        description: err?.message || "Please try again",
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    });
  }, [navigate, provider, searchParams, signInSocialCallback]);

  return (
    <Empty className="flex justify-center items-center">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Spinner />
        </EmptyMedia>
        <EmptyTitle>Signing In...</EmptyTitle>
        <EmptyDescription>
          Completing authentication with {provider}.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
};
