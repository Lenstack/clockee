import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { createServerApi } from "@/lib/api";
import { $auth, clearAuth, setAuth } from "@/stores/(auth)/auth";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { toast } from "sonner";

export const useSignUp = () => {
  return useMutation({
    mutationFn: async ({
      email,
      password,
      name,
    }: {
      name: string;
      email: string;
      password: string;
    }) => {
      const api = await createServerApi("public");

      return api.authentication.SignUp({
        name,
        email,
        password,
      });
    },

    onSuccess: () => {
      toast.success("Account has been created successfully!", {
        description: "Please check your email for a verification link.",
      });
    },
  });
};

export const useSignInCredentials = () => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async ({
      email,
      password,
      twoFactorCode,
    }: {
      email: string;
      password: string;
      twoFactorCode?: string | "";
    }) => {
      const api = await createServerApi("public");

      return api.authentication.SignIn({
        email,
        password,
        two_factor_code: twoFactorCode || "",
      });
    },

    onSuccess: (data) => {
      setAuth({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: data.expires_at,
      });

      navigate(PRIVATE_ROUTES.ORGANIZATIONS, {
        replace: true,
      });
    },
  });
};

export const useSignInSocialCallback = () => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async ({
      provider,
      code,
      state,
      error,
    }: {
      provider: string;
      code: string;
      state: string;
      error: string;
    }) => {
      const api = await createServerApi("public");

      return api.authentication.SignInSocialCallback(provider, {
        code,
        state,
        error,
      });
    },

    onSuccess: (data) => {
      setAuth({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: data.expires_at,
      });

      toast.success("Sign in has been successfuly", {
        description: "Please wait while we redirect you.",
      });

      navigate(PRIVATE_ROUTES.ORGANIZATIONS, { replace: true });
    },

    onError: (err: Error) => {
      toast.error("Failed", {
        description: err.message ?? "Something went wrong. Please try again.",
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    },
  });
};

export const useSignInSocial = () => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async ({ provider }: { provider: string }) => {
      const api = await createServerApi("public");

      return api.authentication.SignInSocial({
        provider: provider,
      });
    },

    onSuccess: (data) => {
      toast.success("Redirecting you to your organization", {
        description: "Please wait while we redirect you.",
      });
      window.location.href = data.redirect_url;
    },

    onError: (err: Error) => {
      toast.error("Failed", {
        description: err.message ?? "Something went wrong. Please try again.",
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    },
  });
};

export const useSignInMagicLink = () => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async ({ email }: { email: string }) => {
      const api = await createServerApi("public");

      return api.authentication.SignInMagicLink({
        email: email,
      });
    },

    onSuccess: () => {
      toast.success("Magic link has been sent to your email.", {
        description: "Please check your inbox and click the link to sign in.",
      });
    },

    onError: (err: Error) => {
      toast.error("Failed", {
        description: err.message ?? "Something went wrong. Please try again.",
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    },
  });
};

export const useSignOut = () => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async () => {
      const api = await createServerApi("private");

      const auth = $auth.get();
      if (!auth) return;

      return api.authentication.SignOut({
        access_token: auth.accessToken,
        refresh_token: auth.refreshToken,
      });
    },

    onSuccess: () => {
      clearAuth();

      navigate(PUBLIC_ROUTES.SIGN_IN, {
        replace: true,
      });
    },
  });
};
