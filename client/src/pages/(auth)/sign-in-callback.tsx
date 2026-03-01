import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { createServerApi } from "@/lib/api";
import { setAuth } from "@/stores/(auth)/auth";
import { useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";

export const SignInCallbackPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { provider } = useParams<{ provider: string }>();
  const hasExecuted = useRef(false);

  useEffect(() => {
    if (hasExecuted.current) return;

    const code = searchParams.get("code");
    const state = searchParams.get("state") || "";
    const error = searchParams.get("error") || "";

    if (error) {
      toast.error("Login provider rejected the request");
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
      return;
    }

    if (!provider || !code) {
      toast.error(
        !provider
          ? "Unknown authentication provider"
          : "No authorization code received",
      );
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
      return;
    }

    hasExecuted.current = true;

    const handleSignIn = async () => {
      try {
        const api = await createServerApi("public");
        const response = await api.authentication.SignInSocialCallback(
          provider,
          { code, state, error },
        );

        if (response.code === 200) {
          setAuth({
            accessToken: response.access_token,
            refreshToken: response.refresh_token,
            expiresAt: response.expires_at,
          });
          toast.success("SignIn has been successful");
          navigate(PRIVATE_ROUTES.ORGS, { replace: true });
        } else {
          toast.error("SignIn has been failed");
          navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
        }
      } catch {
        toast.error("SignIn has been failed");
        navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
      }
    };

    void handleSignIn();
  }, [navigate, provider, searchParams]);

  return (
    <Empty className="h-screen flex justify-center items-center">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Spinner />
        </EmptyMedia>
        <EmptyTitle>Signing In...</EmptyTitle>
        <EmptyDescription>Please wait a moment.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
};
