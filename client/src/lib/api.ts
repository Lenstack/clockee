import Client, { Environment, Local } from "@/generated/client";
import { cookies } from "next/headers";

const COOKIE_NAMES = {
  ACCESS: "cka",
  REFRESH: "ckr",
  EXPIRES: "cke",
} as const;

const getSecret = (): Uint8Array => {
  const secret = process.env.COOKIE_SECRET;
  if (!secret)
    throw new Error("COOKIE_SECRET environment variable is required");
  return new TextEncoder().encode(secret.padEnd(32, "0").slice(0, 32));
};

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

/* =========================
     ENCRYPTION UTILS
========================= */

const encrypt = async (value: string): Promise<string> => {
  const key = await crypto.subtle.importKey(
    "raw",
    getSecret() as BufferSource, // <--- CAST ADDED HERE
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(value);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded,
  );

  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);

  return btoa(String.fromCharCode(...combined))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
};

const decrypt = async (encryptedValue: string): Promise<string | null> => {
  try {
    const base64 = encryptedValue.replace(/-/g, "+").replace(/_/g, "/");
    const combined = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);

    const key = await crypto.subtle.importKey(
      "raw",
      getSecret() as BufferSource, // <--- CAST ADDED HERE
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext,
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
};

/* =========================
     TOKEN MANAGEMENT
========================= */

const isTokenExpiringSoon = (expiresAt: number): boolean => {
  const now = Math.floor(Date.now() / 1000);
  return expiresAt - now < 300;
};

const refreshAccessToken = async (
  refreshToken: string,
  baseUrl: string,
): Promise<TokenResponse | null> => {
  try {
    const response = await fetch(`${baseUrl}/auth/refresh_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("Error refreshing token:", error);
    return null;
  }
};

const updateTokenCookies = async (tokens: TokenResponse) => {
  const cookieStore = await cookies();
  const now = Math.floor(Date.now() / 1000);
  const maxAge = tokens.expires_at - now;

  const [encryptedAccess, encryptedRefresh, encryptedExpires] =
    await Promise.all([
      encrypt(tokens.access_token),
      encrypt(tokens.refresh_token),
      encrypt(tokens.expires_at.toString()),
    ]);

  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };

  cookieStore.set(COOKIE_NAMES.ACCESS, encryptedAccess, {
    ...options,
    maxAge: maxAge > 0 ? maxAge : 0,
  });
  cookieStore.set(COOKIE_NAMES.REFRESH, encryptedRefresh, {
    ...options,
    maxAge: 30 * 24 * 60 * 60,
  });
  cookieStore.set(COOKIE_NAMES.EXPIRES, encryptedExpires, {
    ...options,
    maxAge: maxAge > 0 ? maxAge : 0,
  });
};

/**
 * Obtiene los tokens (access y refresh) desencriptados.
 */
const getTokens = async (): Promise<{
  accessToken: string;
  refreshToken: string;
} | null> => {
  const cookieStore = await cookies();
  const encryptedAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encryptedRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;

  if (!encryptedAccess || !encryptedRefresh) return null;

  const [accessToken, refreshToken] = await Promise.all([
    decrypt(encryptedAccess),
    decrypt(encryptedRefresh),
  ]);

  if (!accessToken || !refreshToken) return null;

  return { accessToken, refreshToken };
};

const getValidToken = async (baseUrl: string): Promise<string | undefined> => {
  const cookieStore = await cookies();
  const encryptedAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encryptedRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;
  const encryptedExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;

  if (!encryptedAccess || !encryptedExpires) return undefined;

  let accessToken = await decrypt(encryptedAccess);
  const expiresAtStr = await decrypt(encryptedExpires);

  if (!accessToken || !expiresAtStr) return undefined;

  const expiresAt = parseInt(expiresAtStr, 10);

  if (isTokenExpiringSoon(expiresAt)) {
    if (!encryptedRefresh) return undefined;
    const refreshToken = await decrypt(encryptedRefresh);
    if (!refreshToken) return undefined;

    const newTokens = await refreshAccessToken(refreshToken, baseUrl);
    if (newTokens) {
      await updateTokenCookies(newTokens);
      accessToken = newTokens.access_token;
    } else {
      cookieStore.delete(COOKIE_NAMES.ACCESS);
      cookieStore.delete(COOKIE_NAMES.REFRESH);
      cookieStore.delete(COOKIE_NAMES.EXPIRES);
      return undefined;
    }
  }

  return accessToken;
};

const getBaseUrl = (): string => {
  return process.env.NODE_ENV === "development"
    ? Local
    : Environment(process.env.NEXT_PUBLIC_ENV || "staging");
};

/* =========================
     API PROXY CLASS
========================= */

class PrivateApi {
  constructor(private pvClient: Client) {}

  get agents() {
    return this.pvClient.agents;
  }
  get authentication() {
    return this.pvClient.authentication;
  }
  get integrations() {
    return this.pvClient.integrations;
  }
  get invoicing() {
    return this.pvClient.invoicing;
  }
  get messaging() {
    return this.pvClient.messaging;
  }
  get notifications() {
    return this.pvClient.notifications;
  }
  get payments() {
    return this.pvClient.payments;
  }
  get reviews() {
    return this.pvClient.reviews;
  }
  get scheduling() {
    return this.pvClient.scheduling;
  }
  get subscriptions() {
    return this.pvClient.subscriptions;
  }
  get usage() {
    return this.pvClient.usage;
  }
}

/**
 * Crea una instancia del API client. Realiza refresh proactivo si es necesario.
 */
const createApi = async (mode: "public" | "private" = "public") => {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  const token = await getValidToken(baseUrl);

  if (!token) {
    throw new Error("No valid session found.");
  }

  const client = new Client(baseUrl, { auth: token });
  return new PrivateApi(client);
};

/* =========================
     EXPORTS
========================= */

export const saveTokens = async (tokens: TokenResponse) =>
  await updateTokenCookies(tokens);

export const clearTokens = async () => {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAMES.ACCESS);
  cookieStore.delete(COOKIE_NAMES.REFRESH);
  cookieStore.delete(COOKIE_NAMES.EXPIRES);
};

export const isAuthenticated = async (): Promise<boolean> => {
  const cookieStore = await cookies();
  const encryptedExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;
  if (!encryptedExpires) return false;
  const expiresAtStr = await decrypt(encryptedExpires);
  if (!expiresAtStr) return false;
  return parseInt(expiresAtStr, 10) > Math.floor(Date.now() / 1000);
};

export { createApi, getTokens };
