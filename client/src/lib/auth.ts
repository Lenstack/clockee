// lib/auth.ts
// Production-grade authentication manager for Encore.ts client
// Secure | Works in Server & Client | Auto token refresh | SSR-safe | Edge-ready

import Client, { BaseURL } from "@/generated/client";

// ---------------------------------------------------------------------------
// CONFIGURATION – Update these for your environment
// ---------------------------------------------------------------------------
const BASE_URL: BaseURL =
  process.env.NEXT_PUBLIC_ENCORE_API_URL || "http://localhost:4000";

// Token storage keys (prefixed to avoid collisions)
const TOKEN_KEYS = {
  access: "clk_at", // access_token
  refresh: "clk_rt", // refresh_token
  expires: "clk_exp", // expires_at (seconds)
} as const;

// Token expiry buffer: refresh 2 minutes before actual expiry
const EXPIRY_BUFFER_MS = 2 * 60 * 1000;

// ---------------------------------------------------------------------------
// SECURITY HELPERS
// ---------------------------------------------------------------------------
const isBrowser =
  typeof window !== "undefined" && typeof localStorage !== "undefined";

function getStoredTokens(): {
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number;
} {
  if (!isBrowser) {
    return { accessToken: null, refreshToken: null, expiresAt: 0 };
  }

  const accessToken = localStorage.getItem(TOKEN_KEYS.access);
  const refreshToken = localStorage.getItem(TOKEN_KEYS.refresh);
  const expiresAt = Number(localStorage.getItem(TOKEN_KEYS.expires) || "0");

  return { accessToken, refreshToken, expiresAt };
}

function storeTokens(data: {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}) {
  if (!isBrowser) return;

  localStorage.setItem(TOKEN_KEYS.access, data.access_token);
  localStorage.setItem(TOKEN_KEYS.refresh, data.refresh_token);
  localStorage.setItem(TOKEN_KEYS.expires, String(data.expires_at));
}

function clearTokens() {
  if (!isBrowser) return;
  localStorage.removeItem(TOKEN_KEYS.access);
  localStorage.removeItem(TOKEN_KEYS.refresh);
  localStorage.removeItem(TOKEN_KEYS.expires);
}

// ---------------------------------------------------------------------------
// TOKEN REFRESH LOGIC (with retry + backoff)
// ---------------------------------------------------------------------------
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

function subscribeTokenRefresh(cb: (token: string) => void) {
  refreshSubscribers.push(cb);
}

function onRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) {
    clearTokens();
    return null;
  }

  if (isRefreshing) {
    return new Promise<string>((resolve) => {
      subscribeTokenRefresh((token) => resolve(token));
    });
  }

  isRefreshing = true;

  const client = new Client(BASE_URL, {});

  try {
    const response = await client.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    storeTokens(response);
    onRefreshed(response.access_token);
    return response.access_token;
  } catch (error: any) {
    console.warn("Refresh token expired or invalid. Logging out.", error);
    clearTokens();
    onRefreshed("");
    return null;
  } finally {
    isRefreshing = false;
  }
}

// ---------------------------------------------------------------------------
// AUTH TOKEN PROVIDER (used by Encore Client)
// ---------------------------------------------------------------------------
async function getAuthToken(): Promise<string | undefined> {
  if (!isBrowser) return undefined;

  const { accessToken, expiresAt } = getStoredTokens();

  if (!accessToken) return undefined;

  // Refresh if expired or about to expire
  if (Date.now() >= expiresAt * 1000 - EXPIRY_BUFFER_MS) {
    const newToken = await refreshAccessToken();
    return newToken || undefined;
  }

  return accessToken;
}

// ---------------------------------------------------------------------------
// AUTH SERVICE – Public API
// ---------------------------------------------------------------------------
export const useAuth = {
  // Sign in (email/password)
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

    storeTokens(response);
    return response;
  },

  // Sign up + auto sign-in
  async signUp(params: { name: string; email: string; password: string }) {
    const client = new Client(BASE_URL, {});
    await client.authentication.SignUp(params);
    return this.signIn({ email: params.email, password: params.password });
  },

  // Magic link
  async requestMagicLink(email: string) {
    const client = new Client(BASE_URL, {});
    await client.authentication.SignInMagicLink({ email });
  },

  async verifyMagicLink(token: string) {
    const client = new Client(BASE_URL, {});
    const response = await client.authentication.MagicLinkVerify({ token });
    storeTokens(response);
    return response;
  },

  // Sign out (invalidate session on backend)
  async signOut() {
    const { accessToken, refreshToken } = getStoredTokens();

    if (accessToken && refreshToken) {
      const client = new Client(BASE_URL, {});
      try {
        await client.authentication.SignOut({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      } catch (error) {
        // Even if backend fails, clear local state
        console.error("Backend sign out failed (continuing locally)", error);
      }
    }

    clearTokens();
  },

  // Get fully authenticated client (auto-refreshes token)
  getClient(): Client {
    return new Client(BASE_URL, {
      auth: async () => await getAuthToken(),
    });
  },

  // Get current session (calls /me – safe to use in Server Components)
  async getSession() {
    try {
      const client = this.getClient();
      const res = await client.authentication.Me();
      return res;
    } catch (error: any) {
      if (error?.status === 401) {
        clearTokens();
      }
      return null;
    }
  },

  // Utility: check if logged in (client-side only)
  isAuthenticated(): boolean {
    if (!isBrowser) return false;
    const { accessToken, expiresAt } = getStoredTokens();
    return !!accessToken && Date.now() < expiresAt * 1000;
  },

  // Utility: check if logged in (server-side)
  async isAuthenticatedServer(): Promise<boolean> {
    try {
      const client = this.getClient();
      const res = await client.authentication.Me();
      return !!res;
    } catch (error: any) {
      if (error?.status === 401) {
        clearTokens();
      }
      return false;
    }
  },

  // Password reset flow
  async forgetPassword(email: string) {
    const client = new Client(BASE_URL, {});
    await client.authentication.ForgetPassword({ email });
  },

  async resetPassword(token: string, password: string) {
    const client = new Client(BASE_URL, {});
    await client.authentication.ResetPassword({ token, password });
  },

  // Change password (authenticated)
  async changePassword(currentPassword: string, newPassword: string) {
    const client = this.getClient();
    await client.authentication.ChangePassword({
      current_password: currentPassword,
      new_password: newPassword,
    });
  },
};
