import { Navigate, type RouteObject } from "react-router";
import { AuthLayout } from "@/layouts/auth-layout";
import { authGuard } from "@/guards/auth-guard";

import { SignInPage } from "@/pages/(auth)/auth/sign-in";
import { SignUpPage } from "@/pages/(auth)/auth/sign-up";
import { MagicLinkPage } from "@/pages/(auth)/auth/magic-link";
import { ForgotPasswordPage } from "@/pages/(auth)/auth/forgot-password";
import { ResetPasswordPage } from "@/pages/(auth)/auth/reset-password";
import { EmailVerificationPage } from "@/pages/(auth)/auth/email-verification";

import { PUBLIC_ROUTES } from "@/constants/routes";

export const authRoutes: RouteObject = {
  path: "/auth",
  element: <AuthLayout />,
  children: authGuard.redirect([
    { index: true, element: <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace /> },
    { path: "sign-in", element: <SignInPage /> },
    { path: "sign-up", element: <SignUpPage /> },
    { path: "magic-link", element: <MagicLinkPage /> },
    { path: "forgot-password", element: <ForgotPasswordPage /> },
    { path: "reset-password", element: <ResetPasswordPage /> },
    { path: "reset-password/:token", element: <ResetPasswordPage /> },
    { path: "verify-email", element: <EmailVerificationPage /> },
  ]),
};
