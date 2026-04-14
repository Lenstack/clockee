import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import {
  getMe,
  refreshToken,
  signIn,
  signInMagicLink,
  signOut,
  signUp,
} from "@/services/auth.service";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";

export function useSignIn() {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: signIn,

    onSuccess: async () => {
      toast.success("Welcome back!", {
        description: `Signed in as been successfully`,
      });
      navigate(PRIVATE_ROUTES.DASHBOARD, { replace: true });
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

  return useMutation({
    mutationFn: () => signOut(),

    onSuccess: async () => {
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

export function useRefreshToken() {
  return useMutation({
    mutationFn: () => refreshToken(),

    onSuccess: async () => {},

    onError: (error) => {
      toast.error("Refresh token failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => getMe(),
  });
}
