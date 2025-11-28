/**
 * Production-grade authentication utility for Next.js
 * Ultra-simple API - just one function call for everything
 */

import Client, { APIError, isAPIError } from "@/generated/client";

// ============================================================================
// Types
// ============================================================================

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

interface User {
  Id: string;
  Name: string;
  Email: string;
  [key: string]: any;
}

interface AuthResult {
  // User data
  user: User | null;
  session: any | null;
  subscription: any | null;
  isAuthenticated: boolean;

  // Authenticated client
  client: Client;

  // Auth actions
  signIn: (
    email: string,
    password: string,
    twoFactorCode?: string,
  ) => Promise<{ success: boolean; error?: string }>;
  signUp: (
    name: string,
    email: string,
    password: string,
  ) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<boolean>;
}

// ============================================================================
// Constants
// ============================================================================

const TOKEN_REFRESH_THRESHOLD = 5 * 60 * 1000; // 5 minutes

// ============================================================================
// Server-side cache
// ============================================================================

let serverAuthCache: AuthResult | null = null;
let serverCacheTime = 0;
const SERVER_CACHE_TTL = 1000; // 1 second cache for server requests

// ============================================================================
// Client-side state
// ============================================================================

let clientAuthCache: AuthResult | null = null;
let refreshPromise: Promise<boolean> | null = null;

// ============================================================================
// THE ONE FUNCTION YOU NEED - WORKS EVERYWHERE
// ============================================================================

/**
 * Get everything you need for authentication in one call
 * Works automatically in server and client components
 *
 * @example Server Component
 * const auth = await useAuth();
 * if (!auth.isAuthenticated) redirect('/login');
 * const appointments = await auth.client.scheduling.GetAppointments();
 *
 * @example Client Component
 * const auth = await useAuth();
 * await auth.signIn(email, password);
 * const user = auth.user;
 */
export async function useAuth(): Promise<AuthResult> {
  const isServer = typeof window === "undefined";

  if (isServer) {
    return await getServerAuth();
  } else {
    return await getClientAuth();
  }
}

// ============================================================================
// Server Implementation
// ============================================================================

async function getServerAuth(): Promise<AuthResult> {
  // Simple server-side cache
  const now = Date.now();
  if (serverAuthCache && now - serverCacheTime < SERVER_CACHE_TTL) {
    return serverAuthCache;
  }

  try {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("access_token")?.value;
    const refreshToken = cookieStore.get("refresh_token")?.value;
    const expiresAt = parseInt(cookieStore.get("expires_at")?.value || "0");

    // Create unauthenticated result
    if (!accessToken || !refreshToken) {
      const result = createUnauthenticatedResult(true);
      serverAuthCache = result;
      serverCacheTime = now;
      return result;
    }

    // Auto-refresh if needed
    if (shouldRefreshToken(expiresAt)) {
      await serverRefreshTokens(refreshToken, cookieStore);
    }

    // Get user data
    const client = createClient(
      () => cookieStore.get("access_token")?.value,
      true,
    );
    const { user, session, subscription } = await client.authentication.Me();

    const result = {
      user,
      session,
      subscription,
      isAuthenticated: true,
      client,
      signIn: async () => ({
        success: false,
        error: "Use client component for auth actions",
      }),
      signUp: async () => ({
        success: false,
        error: "Use client component for auth actions",
      }),
      signOut: async () => serverSignOut(cookieStore),
      refresh: async () => serverRefreshTokens(refreshToken, cookieStore),
    };

    serverAuthCache = result;
    serverCacheTime = now;
    return result;
  } catch (error) {
    console.error("[Auth] Server auth failed:", error);
    const result = createUnauthenticatedResult(true);
    serverAuthCache = result;
    serverCacheTime = now;
    return result;
  }
}

async function serverRefreshTokens(
  refreshToken: string,
  cookieStore: any,
): Promise<boolean> {
  try {
    const client = new Client(getBaseUrl(true));
    const response = await client.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    const COOKIE_OPTIONS = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    };

    cookieStore.set("access_token", response.access_token, COOKIE_OPTIONS);
    cookieStore.set("refresh_token", response.refresh_token, COOKIE_OPTIONS);
    cookieStore.set(
      "expires_at",
      response.expires_at.toString(),
      COOKIE_OPTIONS,
    );

    serverAuthCache = null; // Clear cache
    return true;
  } catch (error) {
    console.error("[Auth] Token refresh failed:", error);
    cookieStore.delete("access_token");
    cookieStore.delete("refresh_token");
    cookieStore.delete("expires_at");
    serverAuthCache = null;
    return false;
  }
}

async function serverSignOut(cookieStore: any): Promise<void> {
  cookieStore.delete("access_token");
  cookieStore.delete("refresh_token");
  cookieStore.delete("expires_at");
  serverAuthCache = null;
}

// ============================================================================
// Client Implementation
// ============================================================================

async function getClientAuth(): Promise<AuthResult> {
  // Return cached result if available
  if (clientAuthCache) {
    return clientAuthCache;
  }

  try {
    const tokens = getStoredTokens();

    if (!tokens) {
      const result = createUnauthenticatedResult(false);
      clientAuthCache = result;
      return result;
    }

    // Auto-refresh if needed
    if (shouldRefreshToken(tokens.expiresAt)) {
      await clientRefreshTokens();
    }

    const client = createClient(
      () => getCookie("access_token") || undefined,
      false,
    );

    // Try to get user data
    let user = null;
    let session = null;
    let subscription = null;
    let isAuthenticated = false;

    try {
      const response = await client.authentication.Me();
      user = response.user;
      session = response.session;
      subscription = response.subscription;
      isAuthenticated = true;
    } catch (error) {
      // User not authenticated
      clearTokens();
      const result = createUnauthenticatedResult(false);
      clientAuthCache = result;
      return result;
    }

    const result = {
      user,
      session,
      subscription,
      isAuthenticated,
      client,
      signIn: clientSignIn,
      signUp: clientSignUp,
      signOut: clientSignOut,
      refresh: clientRefreshTokens,
    };

    clientAuthCache = result;
    return result;
  } catch (error) {
    console.error("[Auth] Client auth failed:", error);
    const result = createUnauthenticatedResult(false);
    clientAuthCache = result;
    return result;
  }
}

async function clientSignIn(
  email: string,
  password: string,
  twoFactorCode?: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const client = new Client(getBaseUrl(false));
    const response = await client.authentication.SignIn({
      email,
      password,
      two_factor_code: twoFactorCode || "",
    });

    setTokens({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
    });

    clientAuthCache = null; // Clear cache to force refresh
    return { success: true };
  } catch (error) {
    if (isAPIError(error)) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "An unexpected error occurred" };
  }
}

async function clientSignUp(
  name: string,
  email: string,
  password: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const client = new Client(getBaseUrl(false));
    await client.authentication.SignUp({ name, email, password });
    return { success: true };
  } catch (error) {
    if (isAPIError(error)) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "An unexpected error occurred" };
  }
}

async function clientSignOut(): Promise<void> {
  try {
    const tokens = getStoredTokens();
    if (tokens) {
      const client = new Client(getBaseUrl(false));
      await client.authentication.SignOut({
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
      });
    }
  } catch (error) {
    console.error("[Auth] Sign out failed:", error);
  } finally {
    clearTokens();
    clientAuthCache = null;
  }
}

async function clientRefreshTokens(): Promise<boolean> {
  // Prevent multiple simultaneous refresh attempts
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = performClientRefresh();
  const result = await refreshPromise;
  refreshPromise = null;

  return result;
}

async function performClientRefresh(): Promise<boolean> {
  try {
    const tokens = getStoredTokens();
    if (!tokens) return false;

    const client = new Client(getBaseUrl(false));
    const response = await client.authentication.RefreshToken({
      refresh_token: tokens.refreshToken,
    });

    setTokens({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
    });

    clientAuthCache = null; // Clear cache
    return true;
  } catch (error) {
    console.error("[Auth] Token refresh failed:", error);
    clearTokens();
    clientAuthCache = null;
    return false;
  }
}

// ============================================================================
// Middleware Helper - Fast cookie check without async
// ============================================================================

/**
 * Synchronously checks if auth cookie exists
 * Perfect for Next.js middleware where you need fast cookie validation
 *
 * @example middleware.ts
 * import { getCookieCache } from '@/lib/auth';
 *
 * export function middleware(request: NextRequest) {
 *   const hasAuth = getCookieCache(request);
 *   if (!hasAuth) return NextResponse.redirect('/login');
 *   return NextResponse.next();
 * }
 */
export function getCookieCache(request?: Request): boolean {
  // In middleware context (with request)
  if (request) {
    const cookie = request.headers.get("cookie");
    if (!cookie) return false;

    return (
      cookie.includes("access_token=") && cookie.includes("refresh_token=")
    );
  }

  // In browser context
  if (typeof document !== "undefined") {
    const cookie = document.cookie;
    return (
      cookie.includes("access_token=") && cookie.includes("refresh_token=")
    );
  }

  // In server context (but not middleware)
  return false;
}

/**
 * Gets cookie value from request (for middleware)
 */
export function getCookieFromRequest(
  request: Request,
  name: string,
): string | null {
  const cookie = request.headers.get("cookie");
  if (!cookie) return null;

  const match = cookie.match(new RegExp("(^|; )" + name + "=([^;]+)"));
  return match ? match[2] : null;
}

/**
 * Force refresh auth state (clears cache)
 * Useful after sign in/out or when you know state changed
 */
export function refreshAuth(): void {
  clientAuthCache = null;
  serverAuthCache = null;
}

// ============================================================================
// Shared Utilities
// ============================================================================

function createClient(
  getToken: () => string | undefined,
  isServer: boolean,
): Client {
  return new Client(getBaseUrl(isServer), { auth: getToken });
}

function createUnauthenticatedResult(isServer: boolean): AuthResult {
  const client = new Client(getBaseUrl(isServer));

  return {
    user: null,
    session: null,
    subscription: null,
    isAuthenticated: false,
    client,
    signIn: isServer
      ? async () => ({
          success: false,
          error: "Use client component for auth actions",
        })
      : clientSignIn,
    signUp: isServer
      ? async () => ({
          success: false,
          error: "Use client component for auth actions",
        })
      : clientSignUp,
    signOut: isServer ? async () => {} : clientSignOut,
    refresh: async () => false,
  };
}

function shouldRefreshToken(expiresAt: number): boolean {
  const now = Date.now();
  return expiresAt - now < TOKEN_REFRESH_THRESHOLD;
}

function getBaseUrl(isServer: boolean): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}

// ============================================================================
// Cookie Helpers (Client-side only)
// ============================================================================

function getStoredTokens(): AuthTokens | null {
  if (typeof document === "undefined") return null;

  const accessToken = getCookie("access_token");
  const refreshToken = getCookie("refresh_token");
  const expiresAt = parseInt(getCookie("expires_at") || "0");

  if (!accessToken || !refreshToken) return null;

  return { accessToken, refreshToken, expiresAt };
}

function setTokens(tokens: AuthTokens): void {
  if (typeof document === "undefined") return;

  const expires = new Date(tokens.expiresAt);
  setCookie("access_token", tokens.accessToken, expires);
  setCookie("refresh_token", tokens.refreshToken, expires);
  setCookie("expires_at", tokens.expiresAt.toString(), expires);
}

function clearTokens(): void {
  if (typeof document === "undefined") return;

  deleteCookie("access_token");
  deleteCookie("refresh_token");
  deleteCookie("expires_at");
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;

  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? match[2] : null;
}

function setCookie(name: string, value: string, expires: Date): void {
  if (typeof document === "undefined") return;

  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; expires=${expires.toUTCString()}; path=/; SameSite=Lax${secure}`;
}

function deleteCookie(name: string): void {
  if (typeof document === "undefined") return;

  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}
