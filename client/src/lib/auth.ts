// lib/auth.ts - Universal Auth for Server & Client Components
import Client, { BaseURL } from "@/generated/client";

// Conditional imports for Next.js
let cookies: any;
if (typeof window === "undefined") {
  // Server-side only
  cookies = require("next/headers").cookies;
}

const BASE_URL: BaseURL =
  process.env.NEXT_PUBLIC_ENCORE_API_URL || "http://localhost:4000";

const TOKEN_KEYS = {
  access: "clk_at",
  refresh: "clk_rt",
  expires: "clk_exp",
} as const;

const EXPIRY_BUFFER_MS = 2 * 60 * 1000;

// Runtime detection
const isServer = typeof window === "undefined";
const isBrowser = !isServer;

// -----------------------------------------------------
// STORAGE ABSTRACTION (Server Cookies / Client LocalStorage)
// -----------------------------------------------------
class TokenStorage {
  async get(key: string): Promise<string | null> {
    if (isServer) {
      const cookieStore = await cookies();
      return cookieStore.get(key)?.value || null;
    } else {
      return localStorage.getItem(key);
    }
  }

  async set(key: string, value: string): Promise<void> {
    if (isServer) {
      const cookieStore = await cookies();
      cookieStore.set(key, value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60, // 30 days
      });
    } else {
      localStorage.setItem(key, value);
    }
  }

  async remove(key: string): Promise<void> {
    if (isServer) {
      const cookieStore = await cookies();
      cookieStore.delete(key);
    } else {
      localStorage.removeItem(key);
    }
  }

  async getAll() {
    return {
      accessToken: await this.get(TOKEN_KEYS.access),
      refreshToken: await this.get(TOKEN_KEYS.refresh),
      expiresAt: Number((await this.get(TOKEN_KEYS.expires)) || "0"),
    };
  }

  async setTokens(data: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  }) {
    await this.set(TOKEN_KEYS.access, data.access_token);
    await this.set(TOKEN_KEYS.refresh, data.refresh_token);
    await this.set(TOKEN_KEYS.expires, String(data.expires_at));
  }

  async clearAll() {
    await this.remove(TOKEN_KEYS.access);
    await this.remove(TOKEN_KEYS.refresh);
    await this.remove(TOKEN_KEYS.expires);
  }
}

const storage = new TokenStorage();

// -----------------------------------------------------
// TOKEN REFRESH (Works in both server and client)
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
    const { refreshToken } = await storage.getAll();

    if (!refreshToken) {
      throw new Error("No refresh token available");
    }

    const client = new Client(BASE_URL);
    const response = await client.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    await storage.setTokens(response);
    notifyRefreshed(response.access_token);

    return response.access_token;
  } catch (err: any) {
    console.warn("Refresh failed, clearing tokens", err);

    if (err?.status === 401 || err?.code === "unauthenticated") {
      await storage.clearAll();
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
  const { accessToken, expiresAt } = await storage.getAll();

  if (!accessToken) return;

  if (accessToken.length < 10) {
    await storage.clearAll();
    return;
  }

  const now = Date.now();
  const exp = expiresAt * 1000;

  // Auto-refresh if expired or about to expire
  if (now >= exp - EXPIRY_BUFFER_MS) {
    const token = await refreshAccessToken();
    return token || undefined;
  }

  return accessToken;
}

// -----------------------------------------------------
// PUBLIC AUTH API (Universal - Works Everywhere)
// -----------------------------------------------------
export const useAuth = {
  /**
   * Sign in with email and password
   * Works in: Server Actions, Route Handlers, Client Components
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

    await storage.setTokens(response);
    return response;
  },

  /**
   * Sign up with name, email and password
   * Works in: Server Actions, Route Handlers, Client Components
   */
  async signUp(params: { name: string; email: string; password: string }) {
    const client = new Client(BASE_URL);

    await client.authentication.SignUp(params);

    // Auto-login after signup
    return this.signIn({ email: params.email, password: params.password });
  },

  /**
   * Request magic link
   * Works in: Server Actions, Route Handlers, Client Components
   */
  async requestMagicLink(email: string) {
    const client = new Client(BASE_URL);
    await client.authentication.SignInMagicLink({ email });
  },

  /**
   * Verify magic link token
   * Works in: Server Actions, Route Handlers, Client Components
   */
  async verifyMagicLink(token: string) {
    const client = new Client(BASE_URL);
    const response = await client.authentication.MagicLinkVerify({ token });
    await storage.setTokens(response);
    return response;
  },

  /**
   * Sign out - blacklist tokens on server
   * Works in: Server Actions, Route Handlers, Client Components
   */
  async signOut() {
    const { accessToken, refreshToken } = await storage.getAll();

    if (!accessToken || !refreshToken) {
      await storage.clearAll();
      return;
    }

    const client = new Client(BASE_URL);

    try {
      await client.authentication.SignOut({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
    } catch (err) {
      console.warn("SignOut API failed, continuing with local cleanup", err);
    }

    await storage.clearAll();
  },

  /**
   * Get authenticated client instance
   * Works in: Server Actions, Route Handlers, Client Components
   */
  getClient(): Client {
    return new Client(BASE_URL, {
      auth: () => getAuthToken(),
    });
  },

  /**
   * Get current session information
   * Works in: Server Components, Client Components, Server Actions
   */
  async getSession() {
    try {
      const client = this.getClient();
      const session = await client.authentication.Me();
      return session;
    } catch (err: any) {
      if (err?.status === 401 || err?.code === "unauthenticated") {
        await storage.clearAll();
      }
      return null;
    }
  },

  /**
   * Check if user is authenticated
   * Works in: Server Components, Client Components
   */
  async isAuthenticated(): Promise<boolean> {
    const { accessToken, expiresAt } = await storage.getAll();

    if (!accessToken) return false;

    return Date.now() < expiresAt * 1000;
  },

  /**
   * Get current user (shorthand for getSession)
   * Works in: Server Components, Client Components
   */
  async getUser() {
    const session = await this.getSession();
    return session?.user || null;
  },

  /**
   * Manually trigger token refresh
   * Works in: Server Actions, Client Components
   */
  async refreshToken(): Promise<boolean> {
    const token = await refreshAccessToken();
    return token !== null;
  },

  /**
   * Password reset request
   * Works in: Server Actions, Route Handlers, Client Components
   */
  async forgetPassword(email: string) {
    const client = new Client(BASE_URL);
    await client.authentication.ForgetPassword({ email });
  },

  /**
   * Reset password with token
   * Works in: Server Actions, Route Handlers, Client Components
   */
  async resetPassword(token: string, password: string) {
    const client = new Client(BASE_URL);
    await client.authentication.ResetPassword({ token, password });
  },

  /**
   * Change password for authenticated user
   * Works in: Server Actions, Client Components
   */
  async changePassword(currentPassword: string, newPassword: string) {
    const client = this.getClient();
    await client.authentication.ChangePassword({
      current_password: currentPassword,
      new_password: newPassword,
    });
  },
};

// Type exports for convenience
export type Session = Awaited<ReturnType<typeof useAuth.getSession>>;
export type User = NonNullable<Session>["user"];
export type SessionData = NonNullable<Session>["session"];
export type Subscription = NonNullable<Session>["subscription"];
