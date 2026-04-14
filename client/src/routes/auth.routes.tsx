/**
 * Auth Routes
 *
 * Routes for authentication flows.
 * Authenticated users are redirected to /dashboard.
 */

import { Navigate, type RouteObject } from "react-router";
import { AuthLayout } from "@/layouts/auth-layout";
import { authGuard } from "@/guards/auth-guard";

import { SignInPage } from "@/pages/(auth)/auth/sign-in";
import { SignUpPage } from "@/pages/(auth)/auth/sign-up";
import { MagicLinkPage } from "@/pages/(auth)/auth/magic-link";

export const authRoutes: RouteObject = {
  path: "/auth",
  element: <AuthLayout />,
  children: authGuard.redirect([
    { index: true, element: <Navigate to="/auth/sign-in" replace /> },
    { path: "sign-in", element: <SignInPage /> },
    { path: "sign-up", element: <SignUpPage /> },
    { path: "magic-link", element: <MagicLinkPage /> },
    // { path: "forgot-password", element: <ForgotPasswordPage /> },
    // { path: "reset-password",  element: <ResetPasswordPage /> },
    // { path: "two-factor",      element: <TwoFactorPage /> },
  ]),
};
