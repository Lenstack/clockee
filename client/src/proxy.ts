import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { getSession, useAuth } from "@/lib/auth";

const PROTECTED_PREFIXES = [
  "/orgs",
  "/account",
  /^\/[^\/]+\/dashboard/,
  /^\/[^\/]+\/onboarding/,
  /^\/[^\/]+\/subscribe/,
  /^\/[^\/]+\/settings/,
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await getSession();
  const auth = useAuth("middleware", session);

  if (
    PROTECTED_PREFIXES.some((rule) =>
      rule instanceof RegExp ? rule.test(pathname) : pathname.startsWith(rule),
    )
  ) {
    const isAuthenticated = await auth.isAuthenticated();
    if (!isAuthenticated) {
      const signInUrl = new URL(PUBLIC_ROUTES.SIGN_IN, request.url);
      signInUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(signInUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
