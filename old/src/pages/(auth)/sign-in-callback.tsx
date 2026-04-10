import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { useSignInSocialCallback } from "@/hooks/use-auth";
import { useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router";
import { toast } from "sonner";

export const SignInCallbackPage = () => {
  const [searchParams] = useSearchParams();
  const { provider } = useParams<{ provider: string }>();
  const { mutate: handleSignInCallback } = useSignInSocialCallback();
  const hasFired = useRef(false);

  useEffect(() => {
    if (hasFired.current || !provider) return;
    hasFired.current = true;

    const code = searchParams.get("code") ?? "";
    const state = searchParams.get("state") ?? "";
    const error = searchParams.get("error") ?? "";

    if (error) {
      toast.error("Sign-in failed", {
        description: searchParams.get("error_description") ?? error,
      });
    }

    handleSignInCallback({ provider, code, state, error });
  }, [provider, searchParams, handleSignInCallback]);

  return (
    <Empty className="h-screen flex justify-center items-center">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Spinner />
        </EmptyMedia>
        <EmptyTitle>Signing In ...</EmptyTitle>
        <EmptyDescription>Please wait a moment.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
};
