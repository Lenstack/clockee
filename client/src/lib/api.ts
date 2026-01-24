import Client, { Environment, Local } from "@/generated/client";
import { cookies } from "next/headers";

// ============================================================================
// CONSTANTS & TYPES
// ============================================================================

const COOKIE_NAMES = {
  ACCESS: "cka",
  REFRESH: "ckr",
  EXPIRES: "cke",
} as const;

const TOKEN_BUFFER_SECONDS = 300; // Refresh 5min before expiry
const REFRESH_TOKEN_MAX_AGE = 2592000; // 30 days in seconds

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

// ============================================================================
// ENCRYPTION - AES-GCM with Web Crypto API
// ============================================================================

const getEncryptionKey = async (): Promise<CryptoKey> => {
  const secret = process.env.COOKIE_SECRET;
  if (!secret) {
    throw new Error("COOKIE_SECRET environment variable is required");
  }

  const keyMaterial = new TextEncoder().encode(
    secret.padEnd(32, "0").slice(0, 32),
  );

  return crypto.subtle.importKey(
    "raw",
    keyMaterial,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
};

const encrypt = async (plaintext: string): Promise<string> => {
  const key = await getEncryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded,
  );

  // Combine IV + ciphertext
  const combined = new Uint8Array(12 + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), 12);

  // URL-safe base64
  return btoa(String.fromCharCode(...combined))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
};

const decrypt = async (ciphertext: string): Promise<string | null> => {
  try {
    const key = await getEncryptionKey();
    const base64 = ciphertext.replace(/-/g, "+").replace(/_/g, "/");
    const combined = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
};

// ============================================================================
// TOKEN OPERATIONS
// ============================================================================

const isTokenExpired = (expiresAt: number): boolean => {
  return expiresAt - Math.floor(Date.now() / 1000) < TOKEN_BUFFER_SECONDS;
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
      cache: "no-store",
    });

    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

const saveCookies = async (tokens: TokenResponse): Promise<void> => {
  const cookieStore = await cookies();
  const now = Math.floor(Date.now() / 1000);
  const maxAge = Math.max(0, tokens.expires_at - now);

  const [encAccess, encRefresh, encExpires] = await Promise.all([
    encrypt(tokens.access_token),
    encrypt(tokens.refresh_token),
    encrypt(String(tokens.expires_at)),
  ]);

  const baseOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };

  cookieStore.set(COOKIE_NAMES.ACCESS, encAccess, { ...baseOptions, maxAge });
  cookieStore.set(COOKIE_NAMES.REFRESH, encRefresh, {
    ...baseOptions,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
  cookieStore.set(COOKIE_NAMES.EXPIRES, encExpires, { ...baseOptions, maxAge });
};

const deleteCookies = async (): Promise<void> => {
  const cookieStore = await cookies();
  Object.values(COOKIE_NAMES).forEach((name) => cookieStore.delete(name));
};

const getValidAccessToken = async (baseUrl: string): Promise<string | null> => {
  const cookieStore = await cookies();

  const encAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;
  const encExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;

  // Case 1: No cookies at all - user not authenticated
  if (!encAccess && !encRefresh && !encExpires) {
    return null;
  }

  // Case 2: Incomplete cookie set - corrupted state, clear everything
  if (!encAccess || !encRefresh || !encExpires) {
    await deleteCookies();
    return null;
  }

  // Case 3: Decrypt all tokens
  const [accessToken, refreshToken, expiresStr] = await Promise.all([
    decrypt(encAccess),
    decrypt(encRefresh),
    decrypt(encExpires),
  ]);

  // Case 4: Failed decryption - corrupted or tampered cookies
  if (!accessToken || !refreshToken || !expiresStr) {
    await deleteCookies();
    return null;
  }

  const expiresAt = parseInt(expiresStr, 10);

  // Case 5: Invalid expiration timestamp
  if (isNaN(expiresAt) || expiresAt <= 0) {
    await deleteCookies();
    return null;
  }

  // Case 6: Token still valid - return it directly
  if (!isTokenExpired(expiresAt)) {
    return accessToken;
  }

  // Case 7: Token expired/expiring - attempt refresh
  const newTokens = await refreshAccessToken(refreshToken, baseUrl);

  if (!newTokens) {
    // Refresh failed - clear cookies and return null
    await deleteCookies();
    return null;
  }

  // Case 8: Refresh successful - save new tokens and return new access token
  await saveCookies(newTokens);
  return newTokens.access_token;
};

const getRawTokens = async (): Promise<{
  accessToken: string;
  refreshToken: string;
} | null> => {
  const cookieStore = await cookies();

  const encAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;

  if (!encAccess || !encRefresh) return null;

  const [accessToken, refreshToken] = await Promise.all([
    decrypt(encAccess),
    decrypt(encRefresh),
  ]);

  if (!accessToken || !refreshToken) return null;

  return { accessToken, refreshToken };
};

// ============================================================================
// API CLIENT
// ============================================================================

const getBaseUrl = (): string => {
  return process.env.NODE_ENV === "development"
    ? Local
    : Environment(process.env.NEXT_PUBLIC_ENV || "staging");
};

class PrivateApiProxy {
  constructor(private client: Client) {}

  get agents() {
    return this.client.agents;
  }
  get authentication() {
    return this.client.authentication;
  }
  get integrations() {
    return this.client.integrations;
  }
  get invoicing() {
    return this.client.invoicing;
  }
  get messaging() {
    return this.client.messaging;
  }
  get notifications() {
    return this.client.notifications;
  }
  get payments() {
    return this.client.payments;
  }
  get reviews() {
    return this.client.reviews;
  }
  get scheduling() {
    return this.client.scheduling;
  }
  get subscriptions() {
    return this.client.subscriptions;
  }
  get usage() {
    return this.client.usage;
  }
}

const createApi = async (
  mode: "public" | "private" = "public",
): Promise<Client | PrivateApiProxy> => {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  const token = await getValidAccessToken(baseUrl);
  if (!token) {
    throw new Error("Authentication required - no valid session found");
  }

  const client = new Client(baseUrl, { auth: token });
  return new PrivateApiProxy(client);
};

// ============================================================================
// UTILITIES
// ============================================================================

const checkAuthenticated = async (): Promise<boolean> => {
  const cookieStore = await cookies();
  const encExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;

  if (!encExpires) return false;

  const expiresStr = await decrypt(encExpires);
  if (!expiresStr) return false;

  const expiresAt = parseInt(expiresStr, 10);
  return expiresAt > Math.floor(Date.now() / 1000);
};

// ============================================================================
// EXPORTS
// ============================================================================

export { createApi, type TokenResponse };
export const saveTokens = saveCookies;
export const clearTokens = deleteCookies;
export const getTokens = getRawTokens;
export const isAuthenticated = checkAuthenticated;
