// lib/auth.ts - Universal Cookie-Based Auth (Next.js 15 Compatible)
import Client, { BaseURL } from "@/generated/client";

const BASE_URL: BaseURL =
  process.env.NEXT_PUBLIC_ENCORE_API_URL || "http://localhost:4000";

const TOKEN_KEYS = {
  access: "clk_at",
  refresh: "clk_rt",
  expires: "clk_exp",
} as const;

const EXPIRY_BUFFER_MS = 2 * 60 * 1000;

const COOKIE_OPTIONS = {
  path: "/",
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 30 * 24 * 60 * 60, // 30 days
  httpOnly: false, // Must be false for client-side JS access
};

// -----------------------------------------------------
// UNIVERSAL COOKIE UTILITIES
// -----------------------------------------------------

/**
 * Get cookie value (works in browser and middleware)
 */
function getCookieValue(name: string, cookieString?: string): string | null {
  // For middleware or when cookie string is provided
  if (cookieString) {
    const value = `; ${cookieString}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) {
      return parts.pop()?.split(";").shift() || null;
    }
    return null;
  }

  // For browser
  if (typeof document !== "undefined") {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) {
      return parts.pop()?.split(";").shift() || null;
    }
  }

  return null;
}

/**
 * Set cookie (browser only - for client components)
 */
function setCookieBrowser(name: string, value: string): void {
  if (typeof document === "undefined") return;

  let cookie = `${name}=${value}`;
  cookie += `; path=${COOKIE_OPTIONS.path}`;
  cookie += `; max-age=${COOKIE_OPTIONS.maxAge}`;
  cookie += `; samesite=${COOKIE_OPTIONS.sameSite}`;

  if (COOKIE_OPTIONS.secure) {
    cookie += "; secure";
  }

  document.cookie = cookie;
}

/**
 * Delete cookie (browser only)
 */
function deleteCookieBrowser(name: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; path=/; max-age=0`;
}

// -----------------------------------------------------
// TOKEN STORAGE (Browser Cookies)
// -----------------------------------------------------
class CookieStorage {
  getAll(cookieString?: string) {
    return {
      accessToken: getCookieValue(TOKEN_KEYS.access, cookieString),
      refreshToken: getCookieValue(TOKEN_KEYS.refresh, cookieString),
      expiresAt: Number(
        getCookieValue(TOKEN_KEYS.expires, cookieString) || "0",
      ),
    };
  }

  setTokens(data: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  }): void {
    setCookieBrowser(TOKEN_KEYS.access, data.access_token);
    setCookieBrowser(TOKEN_KEYS.refresh, data.refresh_token);
    setCookieBrowser(TOKEN_KEYS.expires, String(data.expires_at));
  }

  clearAll(): void {
    deleteCookieBrowser(TOKEN_KEYS.access);
    deleteCookieBrowser(TOKEN_KEYS.refresh);
    deleteCookieBrowser(TOKEN_KEYS.expires);
  }
}

const storage = new CookieStorage();

// -----------------------------------------------------
// TOKEN REFRESH
// -----------------------------------------------------
let isRefreshing = false;
let refreshWaiters: ((t: string | null) => void)[] = [];

function waitForRefresh(): Promise<string | null> {
  return new Promise((resolve) => {
    refreshWaiters.push(resolve);
  });
}

function notifyRefreshed(token: string | null) {
  refreshWaiters.forEach((cb) => cb(token));
  refreshWaiters = [];
}

async function refreshAccessToken(): Promise<string | null> {
  if (isRefreshing) {
    return waitForRefresh();
  }

  isRefreshing = true;

  try {
    const { refreshToken } = storage.getAll();

    if (!refreshToken) {
      throw new Error("No refresh token available");
    }

    const client = new Client(BASE_URL);
    const response = await client.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    storage.setTokens(response);
    notifyRefreshed(response.access_token);

    return response.access_token;
  } catch (err: any) {
    console.warn("Refresh failed, clearing tokens", err);

    if (err?.status === 401 || err?.code === "unauthenticated") {
      storage.clearAll();
    }

    notifyRefreshed(null);
    return null;
  } finally {
    isRefreshing = false;
  }
}

// -----------------------------------------------------
// GET AUTH TOKEN (Auto-refresh if needed)
// -----------------------------------------------------
async function getAuthToken(): Promise<string | undefined> {
  const { accessToken, expiresAt } = storage.getAll();

  if (!accessToken) return;

  if (accessToken.length < 10) {
    storage.clearAll();
    return;
  }

  const now = Date.now();
  const exp = expiresAt * 1000;

  if (now >= exp - EXPIRY_BUFFER_MS) {
    const token = await refreshAccessToken();
    return token || undefined;
  }

  return accessToken;
}

// -----------------------------------------------------
// MIDDLEWARE HELPER (Edge Runtime Compatible)
// -----------------------------------------------------
/**
 * Check authentication from request cookies
 * Use ONLY in middleware (Edge Runtime)
 */
export function isAuthenticatedFromRequest(request: Request): boolean {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return false;

  const { accessToken, expiresAt } = storage.getAll(cookieHeader);

  if (!accessToken) return false;
  return Date.now() < expiresAt * 1000;
}

/**
 * Get user ID from request cookies (for middleware)
 * Returns null if not authenticated
 */
export function getUserIdFromRequest(request: Request): string | null {
  if (!isAuthenticatedFromRequest(request)) return null;

  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const { accessToken } = storage.getAll(cookieHeader);
  if (!accessToken) return null;

  try {
    // Decode JWT (simple base64 decode of payload)
    const parts = accessToken.split(".");
    if (parts.length !== 3) return null;

    const payload = JSON.parse(atob(parts[1]));
    return payload.user_id || payload.sub || null;
  } catch {
    return null;
  }
}

// -----------------------------------------------------
// PUBLIC AUTH API
// -----------------------------------------------------
export const useAuth = {
  /**
   * Sign in with email and password
   * Sets auth cookies automatically (CLIENT SIDE ONLY)
   */
  async signIn(params: {
    email: string;
    password: string;
    twoFactorCode?: string;
  }) {
    const client = new Client(BASE_URL);

    const response = await client.authentication.SignIn({
      email: params.email,
      password: params.password,
      two_factor_code: params.twoFactorCode || "",
    });

    storage.setTokens(response);
    return response;
  },

  /**
   * Sign up with name, email and password
   * Auto-login and set cookies (CLIENT SIDE ONLY)
   */
  async signUp(params: { name: string; email: string; password: string }) {
    const client = new Client(BASE_URL);
    await client.authentication.SignUp(params);
    return this.signIn({ email: params.email, password: params.password });
  },

  /**
   * Request magic link
   */
  async requestMagicLink(email: string) {
    const client = new Client(BASE_URL);
    await client.authentication.SignInMagicLink({ email });
  },

  /**
   * Verify magic link token
   * Sets auth cookies automatically (CLIENT SIDE ONLY)
   */
  async verifyMagicLink(token: string) {
    const client = new Client(BASE_URL);
    const response = await client.authentication.MagicLinkVerify({ token });
    storage.setTokens(response);
    return response;
  },

  /**
   * Sign out - blacklist tokens and clear cookies
   */
  async signOut() {
    const { accessToken, refreshToken } = storage.getAll();

    if (accessToken && refreshToken) {
      const client = new Client(BASE_URL);

      try {
        await client.authentication.SignOut({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      } catch (err) {
        console.warn("SignOut API failed, continuing with cleanup", err);
      }
    }

    storage.clearAll();
  },

  /**
   * Get authenticated client instance
   * Automatically includes auth token from cookies
   */
  getClient(): Client {
    return new Client(BASE_URL, {
      auth: () => getAuthToken(),
    });
  },

  /**
   * Get current session information
   * Works in client components and server actions
   */
  async getSession() {
    try {
      const client = this.getClient();
      const session = await client.authentication.Me();
      return session;
    } catch (err: any) {
      if (err?.status === 401 || err?.code === "unauthenticated") {
        storage.clearAll();
      }
      return null;
    }
  },

  /**
   * Check if user is authenticated (client-side)
   * Reads from cookies
   */
  isAuthenticated(): boolean {
    if (typeof document === "undefined") return false;

    const { accessToken, expiresAt } = storage.getAll();
    if (!accessToken) return false;

    return Date.now() < expiresAt * 1000;
  },

  /**
   * Get current user
   */
  async getUser() {
    const session = await this.getSession();
    return session?.user || null;
  },

  /**
   * Manually trigger token refresh
   */
  async refreshToken(): Promise<boolean> {
    const token = await refreshAccessToken();
    return token !== null;
  },

  /**
   * Password reset request
   */
  async forgetPassword(email: string) {
    const client = new Client(BASE_URL);
    await client.authentication.ForgetPassword({ email });
  },

  /**
   * Reset password with token
   */
  async resetPassword(token: string, password: string) {
    const client = new Client(BASE_URL);
    await client.authentication.ResetPassword({ token, password });
  },

  /**
   * Change password for authenticated user
   */
  async changePassword(currentPassword: string, newPassword: string) {
    const client = this.getClient();
    await client.authentication.ChangePassword({
      current_password: currentPassword,
      new_password: newPassword,
    });
  },

  /**
   * Get raw tokens (for debugging)
   */
  getTokens() {
    return storage.getAll();
  },
};

// -----------------------------------------------------
// SERVER ACTION HELPERS (Next.js 15+)
// -----------------------------------------------------

/**
 * Set auth cookies in Server Action
 * Use this in Server Actions after successful authentication
 *
 * @example
 * "use server"
 * import { setAuthCookies } from "@/lib/auth"
 *
 * export async function loginAction(formData: FormData) {
 *   const response = await client.authentication.SignIn({...})
 *   await setAuthCookies(response)
 * }
 */
export async function setAuthCookies(data: {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}) {
  // Dynamically import cookies only when needed (server-side)
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();

  cookieStore.set(TOKEN_KEYS.access, data.access_token, COOKIE_OPTIONS);
  cookieStore.set(TOKEN_KEYS.refresh, data.refresh_token, COOKIE_OPTIONS);
  cookieStore.set(TOKEN_KEYS.expires, String(data.expires_at), COOKIE_OPTIONS);
}

/**
 * Clear auth cookies in Server Action
 * Use this in Server Actions for sign out
 *
 * @example
 * "use server"
 * import { clearAuthCookies } from "@/lib/auth"
 *
 * export async function logoutAction() {
 *   await clearAuthCookies()
 * }
 */
export async function clearAuthCookies() {
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();

  cookieStore.delete(TOKEN_KEYS.access);
  cookieStore.delete(TOKEN_KEYS.refresh);
  cookieStore.delete(TOKEN_KEYS.expires);
}

/**
 * Get session from Server Component or Server Action
 *
 * @example
 * import { getServerSession } from "@/lib/auth"
 *
 * export default async function Page() {
 *   const session = await getServerSession()
 *   if (!session) redirect("/login")
 *   return <div>Welcome {session.user.Name}</div>
 * }
 */
export async function getServerSession() {
  try {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();

    const accessToken = cookieStore.get(TOKEN_KEYS.access)?.value;
    if (!accessToken) return null;

    const client = new Client(BASE_URL, {
      auth: () => Promise.resolve(accessToken),
    });

    return await client.authentication.Me();
  } catch (err: any) {
    if (err?.status === 401 || err?.code === "unauthenticated") {
      await clearAuthCookies();
    }
    return null;
  }
}

// Type exports
export type Session = Awaited<ReturnType<typeof useAuth.getSession>>;
export type User = NonNullable<Session>["user"];
export type SessionData = NonNullable<Session>["session"];
export type Subscription = NonNullable<Session>["subscription"];
