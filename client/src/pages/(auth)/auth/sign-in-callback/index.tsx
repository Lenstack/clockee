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
  const hasExecuted = useRef(false);

  const { mutateAsync: signInSocialCallback } = useSignInSocialCallback();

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

    void signInSocialCallback({
      provider,
      request: { code, state, error },
    });
  }, [navigate, provider, searchParams, signInSocialCallback]);

  return (
    <Empty className="flex justify-center items-center">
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
