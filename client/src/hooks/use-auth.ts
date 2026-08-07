import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useLocation } from "react-router";
import { toast } from "sonner";
import {
  getMe,
  signIn,
  signInMagicLink,
  signOut,
  signUp,
  forgotPassword,
  resetPassword,
  sendEmailVerification,
  verifyEmail,
  signInSocial,
  signInSocialCallback,
  refreshToken,
} from "@/services/auth.service";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import type { dto } from "@/generated/client";

export function useSignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: signIn,

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Welcome back!", { description: "Signed in successfully" });
      const from = (location.state as { from?: string })?.from;
      navigate(from ?? PRIVATE_ROUTES.ORGANIZATIONS, { replace: true });
    },

    onError: (error) => {
      toast.error("Sign in failed", {
        description: error.message || "Invalid email or password",
      });
    },
  });
}

export function useSignUp() {
  return useMutation({
    mutationFn: signUp,

    onSuccess: async () => {
      toast.success("Signed up successfully!", {
        description: `Please check your email for a verification code.`,
      });
    },

    onError: (error) => {
      toast.error("Sign up failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useSignInMagicLink() {
  return useMutation({
    mutationFn: signInMagicLink,

    onSuccess: async () => {
      toast.success("Magic link sent!", {
        description: `Please check your email for magic link.`,
      });
    },

    onError: (error) => {
      toast.error("Sign in failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => signOut(),

    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["me"] });
      queryClient.clear();

      toast.success("Signed out successfully!", {
        description: `You have been signed out.`,
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    },

    onError: (error) => {
      toast.error("Sign out failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => getMe(),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRefreshToken() {
  return useMutation({
    mutationFn: refreshToken,
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: forgotPassword,

    onSuccess: async () => {
      toast.success("Reset link sent!", {
        description: `Please check your email for password reset instructions.`,
      });
    },

    onError: (error) => {
      toast.error("Failed to send reset link", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useResetPassword() {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: resetPassword,

    onSuccess: async () => {
      toast.success("Password reset!", {
        description: `Your password has been reset successfully. Please sign in.`,
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    },

    onError: (error) => {
      toast.error("Reset failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useVerifyEmail() {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: verifyEmail,

    onSuccess: async () => {
      toast.success("Email verified!", {
        description: `Your email has been verified successfully.`,
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    },

    onError: (error) => {
      toast.error("Verification failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useSendEmailVerification() {
  return useMutation({
    mutationFn: sendEmailVerification,

    onSuccess: async () => {
      toast.success("Verification sent!", {
        description: `Please check your email for the verification code.`,
      });
    },

    onError: (error) => {
      toast.error("Failed to send verification", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useSignInSocial() {
  return useMutation({
    mutationFn: signInSocial,

    onSuccess: async (response) => {
      if (response.redirect_url) {
        window.location.href = response.redirect_url;
      }
    },

    onError: (error) => {
      toast.error("Social sign-in failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useSignInSocialCallback() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      provider,
      request,
    }: {
      provider: string;
      request: dto.SignInSocialCallbackRequest;
    }) => signInSocialCallback(provider, request),

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Welcome!", { description: "Signed in successfully" });
      navigate(PRIVATE_ROUTES.ORGANIZATIONS, { replace: true });
    },

    onError: (error) => {
      toast.error("Social sign-in failed", {
        description: error?.message || "Unexpected error",
      });
      navigate(PUBLIC_ROUTES.SIGN_IN, { replace: true });
    },
  });
}
