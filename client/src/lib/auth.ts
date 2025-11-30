// lib/auth.ts - Universal Iron Session Auth (Framework Agnostic)
import Client, { BaseURL } from "@/generated/client";
import { sealData, unsealData } from "iron-session";

const BASE_URL: BaseURL =
  process.env.NEXT_PUBLIC_ENCORE_API_URL || "http://localhost:4000";

// -----------------------------------------------------
// IRON SESSION CONFIGURATION
// -----------------------------------------------------

const SESSION_OPTIONS = {
  password:
    process.env.SESSION_SECRET ||
    "complex_password_at_least_32_characters_long_required_for_security",
  cookieName: "clk_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true, // Secure: not accessible via client JS
    sameSite: "lax" as const,
    maxAge: 30 * 24 * 60 * 60, // 30 days in seconds
    path: "/",
  },
  ttl: 30 * 24 * 60 * 60, // 30 days in seconds
};

// Session data structure
interface SessionData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  userId?: string;
}

const EXPIRY_BUFFER_MS = 2 * 60 * 1000;

// -----------------------------------------------------
// UNIVERSAL COOKIE UTILITIES
// -----------------------------------------------------

/**
 * Get cookie value (works in browser and server)
 */
function getCookieValue(name: string, cookieString?: string): string | null {
  // For server or when cookie string is provided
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
 * Set cookie (browser only)
 */
function setCookieBrowser(name: string, value: string, maxAge: number): void {
  if (typeof document === "undefined") return;

  let cookie = `${name}=${value}`;
  cookie += `; path=${SESSION_OPTIONS.cookieOptions.path}`;
  cookie += `; max-age=${maxAge}`;
  cookie += `; samesite=${SESSION_OPTIONS.cookieOptions.sameSite}`;

  if (SESSION_OPTIONS.cookieOptions.secure) {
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
// SESSION STORAGE (Iron Session)
// -----------------------------------------------------

class IronSessionStorage {
  /**
   * Seal and store session data (client-side)
   */
  async setSession(data: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  }): Promise<void> {
    if (typeof document === "undefined") {
      throw new Error("setSession can only be called client-side");
    }

    const sessionData: SessionData = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_at,
      userId: this.extractUserId(data.access_token),
    };

    const sealed = await sealData(sessionData, {
      password: SESSION_OPTIONS.password,
      ttl: SESSION_OPTIONS.ttl,
    });

    setCookieBrowser(
      SESSION_OPTIONS.cookieName,
      sealed,
      SESSION_OPTIONS.cookieOptions.maxAge,
    );
  }

  /**
   * Unseal and get session data
   */
  async getSession(cookieString?: string): Promise<SessionData | null> {
    const sealed = getCookieValue(SESSION_OPTIONS.cookieName, cookieString);
    if (!sealed) return null;

    try {
      const data = await unsealData<SessionData>(sealed, {
        password: SESSION_OPTIONS.password,
        ttl: SESSION_OPTIONS.ttl,
      });

      return data;
    } catch (err) {
      console.warn("Failed to unseal session:", err);
      return null;
    }
  }

  /**
   * Clear session (client-side)
   */
  clearSession(): void {
    if (typeof document === "undefined") return;
    deleteCookieBrowser(SESSION_OPTIONS.cookieName);
  }

  /**
   * Extract user ID from JWT token
   */
  private extractUserId(token: string): string | undefined {
    try {
      const parts = token.split(".");
      if (parts.length !== 3) return undefined;

      const payload = JSON.parse(atob(parts[1]));
      return payload.user_id || payload.sub || undefined;
    } catch {
      return undefined;
    }
  }
}

const storage = new IronSessionStorage();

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

async function refreshAccessToken(
  cookieString?: string,
): Promise<string | null> {
  if (isRefreshing) {
    return waitForRefresh();
  }

  isRefreshing = true;

  try {
    const session = await storage.getSession(cookieString);

    if (!session?.refreshToken) {
      throw new Error("No refresh token available");
    }

    const client = new Client(BASE_URL);
    const response = await client.authentication.RefreshToken({
      refresh_token: session.refreshToken,
    });

    // Update session on client-side
    if (typeof document !== "undefined") {
      await storage.setSession(response);
    }

    notifyRefreshed(response.access_token);
    return response.access_token;
  } catch (err: any) {
    console.warn("Refresh failed, clearing session", err);

    if (err?.status === 401 || err?.code === "unauthenticated") {
      storage.clearSession();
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

async function getAuthToken(
  cookieString?: string,
): Promise<string | undefined> {
  const session = await storage.getSession(cookieString);

  if (!session?.accessToken) return undefined;

  if (session.accessToken.length < 10) {
    storage.clearSession();
    return undefined;
  }

  const now = Date.now();
  const exp = session.expiresAt * 1000;

  if (now >= exp - EXPIRY_BUFFER_MS) {
    const token = await refreshAccessToken(cookieString);
    return token || undefined;
  }

  return session.accessToken;
}

// -----------------------------------------------------
// MIDDLEWARE HELPER (Edge Runtime Compatible)
// -----------------------------------------------------

/**
 * Check authentication from request cookies
 * Use in middleware (Edge Runtime)
 */
export async function isAuthenticatedFromRequest(
  request: Request,
): Promise<boolean> {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return false;

  const session = await storage.getSession(cookieHeader);
  if (!session?.accessToken) return false;

  return Date.now() < session.expiresAt * 1000;
}

/**
 * Get user ID from request cookies (for middleware)
 * Returns null if not authenticated
 */
export async function getUserIdFromRequest(
  request: Request,
): Promise<string | null> {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const session = await storage.getSession(cookieHeader);
  if (!session?.accessToken) return null;

  if (Date.now() >= session.expiresAt * 1000) return null;

  return session.userId || null;
}

// -----------------------------------------------------
// PUBLIC AUTH API
// -----------------------------------------------------

export const useAuth = {
  /**
   * Sign in with email and password
   * Sets auth session automatically (CLIENT SIDE ONLY)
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

    await storage.setSession(response);
    return response;
  },

  /**
   * Sign up with name, email and password
   * Auto-login and set session (CLIENT SIDE ONLY)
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
   * Sets auth session automatically (CLIENT SIDE ONLY)
   */
  async verifyMagicLink(token: string) {
    const client = new Client(BASE_URL);
    const response = await client.authentication.MagicLinkVerify({ token });
    await storage.setSession(response);
    return response;
  },

  /**
   * Sign out - blacklist tokens and clear session
   */
  async signOut() {
    const session = await storage.getSession();

    if (session?.accessToken && session?.refreshToken) {
      const client = new Client(BASE_URL);

      try {
        await client.authentication.SignOut({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        });
      } catch (err) {
        console.warn("SignOut API failed, continuing with cleanup", err);
      }
    }

    storage.clearSession();
  },

  /**
   * Get authenticated client instance
   * Automatically includes auth token from session
   */
  getClient(cookieString?: string): Client {
    return new Client(BASE_URL, {
      auth: () => getAuthToken(cookieString),
    });
  },

  /**
   * Get current session information
   * Works in client components and server actions
   */
  async getSession(cookieString?: string) {
    try {
      const client = this.getClient(cookieString);
      const session = await client.authentication.Me();
      return session;
    } catch (err: any) {
      if (err?.status === 401 || err?.code === "unauthenticated") {
        storage.clearSession();
      }
      return null;
    }
  },

  /**
   * Check if user is authenticated (client-side)
   * Reads from session
   */
  async isAuthenticated(): Promise<boolean> {
    if (typeof document === "undefined") return false;

    const session = await storage.getSession();
    if (!session?.accessToken) return false;

    return Date.now() < session.expiresAt * 1000;
  },

  /**
   * Get current user
   */
  async getUser(cookieString?: string) {
    const session = await this.getSession(cookieString);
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
   * Get raw session data (for debugging)
   */
  async getSessionData(cookieString?: string) {
    return storage.getSession(cookieString);
  },
};

// -----------------------------------------------------
// SERVER ACTION HELPERS (Next.js, SvelteKit, etc.)
// -----------------------------------------------------

/**
 * Set auth session in Server Action
 * Use this in Server Actions after successful authentication
 *
 * @example Next.js
 * "use server"
 * import { setAuthSession } from "@/lib/auth"
 *
 * export async function loginAction(formData: FormData) {
 *   const response = await client.authentication.SignIn({...})
 *   await setAuthSession(response)
 * }
 */
export async function setAuthSession(data: {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}) {
  const sessionData: SessionData = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: data.expires_at,
  };

  const sealed = await sealData(sessionData, {
    password: SESSION_OPTIONS.password,
    ttl: SESSION_OPTIONS.ttl,
  });

  // Dynamically import cookies only when needed (server-side)
  try {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();

    cookieStore.set(
      SESSION_OPTIONS.cookieName,
      sealed,
      SESSION_OPTIONS.cookieOptions,
    );
  } catch {
    // Fallback: return sealed data for manual cookie setting
    return sealed;
  }
}

/**
 * Clear auth session in Server Action
 * Use this in Server Actions for sign out
 *
 * @example Next.js
 * "use server"
 * import { clearAuthSession } from "@/lib/auth"
 *
 * export async function logoutAction() {
 *   await clearAuthSession()
 * }
 */
export async function clearAuthSession() {
  try {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();

    cookieStore.delete(SESSION_OPTIONS.cookieName);
  } catch {
    // Fallback: return null for manual cookie deletion
    return null;
  }
}

/**
 * Get session from Server Component or Server Action
 *
 * @example Next.js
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

    const sealed = cookieStore.get(SESSION_OPTIONS.cookieName)?.value;
    if (!sealed) return null;

    const sessionData = await unsealData<SessionData>(sealed, {
      password: SESSION_OPTIONS.password,
      ttl: SESSION_OPTIONS.ttl,
    });

    if (!sessionData?.accessToken) return null;

    const client = new Client(BASE_URL, {
      auth: () => Promise.resolve(sessionData.accessToken),
    });

    return await client.authentication.Me();
  } catch (err: any) {
    if (err?.status === 401 || err?.code === "unauthenticated") {
      await clearAuthSession();
    }
    return null;
  }
}

/**
 * Get server session data (without API call)
 * Useful for getting tokens directly
 */
export async function getServerSessionData(): Promise<SessionData | null> {
  try {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();

    const sealed = cookieStore.get(SESSION_OPTIONS.cookieName)?.value;
    if (!sealed) return null;

    return await unsealData<SessionData>(sealed, {
      password: SESSION_OPTIONS.password,
      ttl: SESSION_OPTIONS.ttl,
    });
  } catch (err) {
    console.warn("Failed to get server session data:", err);
    return null;
  }
}

// Type exports
export type Session = Awaited<ReturnType<typeof useAuth.getSession>>;
export type User = NonNullable<Session>["user"];
export type SessionDataType = NonNullable<Session>["session"];
export type Subscription = NonNullable<Session>["subscription"];
