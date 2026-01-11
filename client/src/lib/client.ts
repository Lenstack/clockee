// lib/api.ts
// Universal Encore API client for Next.js - Works everywhere
// Compatible with: Server Components, Client Components, Server Actions, API Routes, Middleware

import { cookies } from "next/headers";
import Client, { dto } from "@/generated/client";

const COOKIE = process.env.COOKIE_NAME || "__session";
const SECRET =
  process.env.APP_SECRET || "K6iUVmSU2lqdQfoGPIu2EGzSF7MoOWQS1DPvSMetB8w=";
const BASE_URL = process.env.API_URL || "http://localhost:4000";

// ============================================================================
// CRYPTO (Edge-compatible)
// ============================================================================

async function encrypt(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(SECRET.padEnd(32, "0").slice(0, 32)),
    "AES-GCM",
    false,
    ["encrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(data),
  );
  const combined = new Uint8Array(12 + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), 12);
  return btoa(String.fromCharCode(...combined));
}

async function decrypt(data: string): Promise<string | null> {
  try {
    const enc = new TextEncoder();
    const combined = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(SECRET.padEnd(32, "0").slice(0, 32)),
      "AES-GCM",
      false,
      ["decrypt"],
    );
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: combined.slice(0, 12) },
      key,
      combined.slice(12),
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
}

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

interface Session {
  access: string;
  refresh: string;
  exp: number;
}

async function getSession(): Promise<Session | null> {
  try {
    const c = (await cookies()).get(COOKIE)?.value;
    if (!c) return null;
    const json = await decrypt(c);
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

async function setSession(s: Session): Promise<void> {
  const encrypted = await encrypt(JSON.stringify(s));
  (await cookies()).set({
    name: COOKIE,
    value: encrypted,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(s.exp * 1000),
  });
}

async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

// ============================================================================
// TOKEN REFRESH
// ============================================================================

let refreshing: Promise<Session | null> | null = null;

async function refreshToken(s: Session): Promise<Session | null> {
  if (refreshing) return refreshing;

  refreshing = (async () => {
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh_token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: s.refresh }),
      });

      if (!res.ok) {
        await clearSession();
        return null;
      }

      const data = await res.json();
      const newSession: Session = {
        access: data.access_token,
        refresh: data.refresh_token,
        exp: data.expires_at,
      };

      await setSession(newSession);
      return newSession;
    } catch {
      await clearSession();
      return null;
    }
  })();

  const result = await refreshing;
  refreshing = null;
  return result;
}

async function getValidSession(): Promise<Session | null> {
  let s = await getSession();
  if (!s) return null;

  // Refresh if expires in < 5min
  if (s.exp - Math.floor(Date.now() / 1000) < 300) {
    s = await refreshToken(s);
  }

  return s;
}

// ============================================================================
// API CLIENT PROXY
// ============================================================================

class EncoreAPI {
  private clientPromise: Promise<Client> | null = null;

  /**
   * Get authenticated Encore client
   * Auto-refreshes tokens transparently
   * Throws if not authenticated
   */
  private async getClient(): Promise<Client> {
    if (this.clientPromise) return this.clientPromise;

    this.clientPromise = (async () => {
      const s = await getValidSession();
      if (!s) {
        this.clientPromise = null;
        throw new Error("UNAUTHORIZED");
      }
      return new Client(BASE_URL, { auth: s.access });
    })();

    try {
      return await this.clientPromise;
    } catch (error) {
      this.clientPromise = null;
      throw error;
    }
  }

  // Service clients - auto-authenticated
  get agents() {
    return new Proxy({} as Client["agents"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.agents as any)[method](...args);
        },
    });
  }

  get authentication() {
    return new Proxy({} as Client["authentication"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.authentication as any)[method](...args);
        },
    });
  }

  get integrations() {
    return new Proxy({} as Client["integrations"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.integrations as any)[method](...args);
        },
    });
  }

  get invoicing() {
    return new Proxy({} as Client["invoicing"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.invoicing as any)[method](...args);
        },
    });
  }

  get messaging() {
    return new Proxy({} as Client["messaging"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.messaging as any)[method](...args);
        },
    });
  }

  get notifications() {
    return new Proxy({} as Client["notifications"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.notifications as any)[method](...args);
        },
    });
  }

  get payments() {
    return new Proxy({} as Client["payments"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.payments as any)[method](...args);
        },
    });
  }

  get reviews() {
    return new Proxy({} as Client["reviews"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.reviews as any)[method](...args);
        },
    });
  }

  get scheduling() {
    return new Proxy({} as Client["scheduling"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.scheduling as any)[method](...args);
        },
    });
  }

  get subscriptions() {
    return new Proxy({} as Client["subscriptions"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.subscriptions as any)[method](...args);
        },
    });
  }

  get usage() {
    return new Proxy({} as Client["usage"], {
      get:
        (_, method) =>
        async (...args: any[]) => {
          const client = await this.getClient();
          return (client.usage as any)[method](...args);
        },
    });
  }

  // ============================================================================
  // AUTH METHODS
  // ============================================================================

  /**
   * Sign in with email/password and store session
   *
   * @example
   * await api.signIn({ email, password, two_factor_code: '' });
   */
  async signIn(credentials: {
    email: string;
    password: string;
    two_factor_code?: string;
  }): Promise<void> {
    const tempClient = new Client(BASE_URL, {});
    const res = await tempClient.authentication.SignIn({
      email: credentials.email,
      password: credentials.password,
      two_factor_code: credentials.two_factor_code || "",
    });

    await setSession({
      access: res.access_token,
      refresh: res.refresh_token,
      exp: res.expires_at,
    });
  }

  /**
   * Sign in with magic link and store session
   *
   * @example
   * await api.magicLinkVerify({ token });
   */
  async magicLinkVerify(params: { token: string }): Promise<void> {
    const tempClient = new Client(BASE_URL, {});
    const res = await tempClient.authentication.MagicLinkVerify(params);

    await setSession({
      access: res.access_token,
      refresh: res.refresh_token,
      exp: res.expires_at,
    });
  }

  /**
   * Handle social auth callback and store session
   *
   * @example
   * await api.signInSocialCallback('google', { code, state });
   */
  async signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ): Promise<void> {
    const tempClient = new Client(BASE_URL, {});
    const res = await tempClient.authentication.SignInSocialCallback(
      provider,
      params,
    );

    await setSession({
      access: res.access_token,
      refresh: res.refresh_token,
      exp: res.expires_at,
    });
  }

  /**
   * Sign out and clear session
   *
   * @example
   * await api.signOut();
   */
  async signOut(): Promise<void> {
    try {
      const client = await this.getClient();
      const response = await getSession();
      if (response) {
        await client.authentication.SignOut({
          access_token: response?.access,
          refresh_token: response?.refresh,
        });
      }
    } finally {
      await clearSession();
      this.clientPromise = null;
    }
  }

  /**
   * Check if user has valid session (for middleware)
   * Only checks cookie existence and expiry - fast!
   *
   * @example
   * if (!await api.isAuthenticated()) redirect('/login');
   */
  async isAuthenticated(): Promise<boolean> {
    const s = await getSession();
    return s !== null && s.exp > Math.floor(Date.now() / 1000);
  }
}

// ============================================================================
// EXPORT SINGLETON
// ============================================================================

/**
 * Global API instance
 * Use this everywhere in your app
 *
 * @example
 * // Server Component
 * const user = await api.authentication.Me();
 * const appointments = await api.scheduling.GetAppointments({...});
 *
 * // Server Action
 * await api.signIn({ email, password });
 * await api.signOut();
 *
 * // Middleware
 * if (!await api.isAuthenticated()) redirect('/login');
 */
export const api = new EncoreAPI();
