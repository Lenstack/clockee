/**
 * Auth Routes
 *
 * Routes for authentication flows.
 * Redirects authenticated users away from these pages.
 *
 * Routes:
 * - /auth/sign-in - Credentials and social sign in
 * - /auth/sign-up - Account creation
 * - /auth/forgot-password - Password reset request
 * - /auth/reset-password - Password reset with token
 * - /auth/two-factor - 2FA verification
 * - /auth/magic-link - Magic link authentication
 */

import { Navigate, type RouteObject } from "react-router";
import { AuthLayout } from "@/layouts/auth-layout";

// Auth Pages
import { SignInPage } from "@/pages/(auth)/auth/sign-in";
import { SignUpPage } from "@/pages/(auth)/auth/sign-up";
import { MagicLinkPage } from "@/pages/(auth)/auth/magic-link";

/**
 * Auth routes wrapped with AuthGuard and AuthLayout
 */
export const authRoutes: RouteObject = {
  path: "/auth",
  element: <AuthLayout />,
  children: [
    { index: true, element: <Navigate to="/auth/sign-in" replace /> },
    { path: "sign-in", element: <SignInPage /> },
    { path: "sign-up", element: <SignUpPage /> },
    //{ path: "forgot-password", element: <ForgotPasswordPage /> },
    //{ path: "reset-password", element: <ResetPasswordPage /> },
    //{ path: "two-factor", element: <TwoFactorPage /> },
    { path: "magic-link", element: <MagicLinkPage /> },
  ],
};
