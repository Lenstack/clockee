import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCookieCache } from "@/lib/auth";
import { PUBLIC_ROUTES } from "@/constants/routes";

const PROTECTED_PREFIXES = [
  "/orgs",
  "/account",
  /^\/[^\/]+\/dashboard/,
  /^\/[^\/]+\/onboarding/,
  /^\/[^\/]+\/subscribe/,
  /^\/[^\/]+\/settings/,
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((rule) =>
    rule instanceof RegExp ? rule.test(pathname) : pathname.startsWith(rule),
  );

  if (isProtected) {
    const hasAuth = getCookieCache(request);

    if (!hasAuth) {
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
