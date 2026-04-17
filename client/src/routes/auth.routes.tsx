import { Navigate, type RouteObject } from "react-router";
import { AuthLayout } from "@/layouts/auth-layout";

import { SignInPage } from "@/pages/(auth)/auth/sign-in";
import { SignUpPage } from "@/pages/(auth)/auth/sign-up";
import { MagicLinkPage } from "@/pages/(auth)/auth/magic-link";
import { ForgotPasswordPage } from "@/pages/(auth)/auth/forgot-password";
import { ResetPasswordPage } from "@/pages/(auth)/auth/reset-password";
import { EmailVerificationPage } from "@/pages/(auth)/auth/email-verification";
import { SendEmailVerificationPage } from "@/pages/(auth)/auth/send-email-verification";
import { SignInCallbackPage } from "@/pages/(auth)/auth/sign-in-callback";

import { PUBLIC_ROUTES } from "@/constants/routes";

export const authRoutes: RouteObject = {
  path: "/auth",
  element: <AuthLayout />,
  children: [
    { index: true, element: <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace /> },
    { path: PUBLIC_ROUTES.SIGN_IN, element: <SignInPage /> },
    { path: PUBLIC_ROUTES.SIGN_UP, element: <SignUpPage /> },
    { path: PUBLIC_ROUTES.MAGIC_LINK, element: <MagicLinkPage /> },
    { path: PUBLIC_ROUTES.FORGOT_PASSWORD, element: <ForgotPasswordPage /> },
    { path: PUBLIC_ROUTES.RESET_PASSWORD, element: <ResetPasswordPage /> },
    {
      path: PUBLIC_ROUTES.EMAIL_VERIFICATION,
      element: <EmailVerificationPage />,
    },
    {
      path: PUBLIC_ROUTES.SEND_EMAIL_VERIFICATION,
      element: <SendEmailVerificationPage />,
    },
    { path: PUBLIC_ROUTES.SIGN_IN_CALLBACK, element: <SignInCallbackPage /> },
  ],
};
