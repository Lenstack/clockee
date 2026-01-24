import Client, { Environment, Local } from "@/generated/client";
import { cookies } from "next/headers";

// ============================================================================
// CONSTANTS & TYPES
// ============================================================================

const COOKIE_NAMES = {
  ACCESS: "cka",
  REFRESH: "ckr",
  EXPIRES: "cke",
  REFRESH_LOCK: "ckl", // Prevent concurrent refresh attempts
} as const;

const TOKEN_BUFFER_SECONDS = 300; // Refresh 5min before expiry (más margen)
const REFRESH_TOKEN_MAX_AGE = 14 * 24 * 60 * 60; // 14 days
const REFRESH_LOCK_TTL = 30; // 30 seconds lock

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface CachedTokens {
  accessToken: string;
  expiresAt: number;
  refreshToken: string;
}

// ============================================================================
// IN-MEMORY CACHE - Zero cost, ultra-fast
// ============================================================================

class TokenCache {
  private static cache = new Map<string, CachedTokens>();
  private static readonly MAX_SIZE = 1000; // Prevent memory bloat
  private static readonly CLEANUP_THRESHOLD = 1200;

  static set(key: string, tokens: CachedTokens): void {
    // Cleanup old entries if cache is too large
    if (this.cache.size > this.CLEANUP_THRESHOLD) {
      const now = Math.floor(Date.now() / 1000);
      for (const [k, v] of this.cache.entries()) {
        if (v.expiresAt < now) {
          this.cache.delete(k);
        }
      }
    }

    // Only cache if not at max size
    if (this.cache.size < this.MAX_SIZE) {
      this.cache.set(key, tokens);
    }
  }

  static get(key: string): CachedTokens | null {
    const cached = this.cache.get(key);
    if (!cached) return null;

    const now = Math.floor(Date.now() / 1000);
    // Return cached token if still valid (with buffer)
    if (cached.expiresAt - now > TOKEN_BUFFER_SECONDS) {
      return cached;
    }

    // Expired - remove from cache
    this.cache.delete(key);
    return null;
  }

  static invalidate(key: string): void {
    this.cache.delete(key);
  }

  static clear(): void {
    this.cache.clear();
  }
}

// ============================================================================
// ENCRYPTION - AES-GCM with Web Crypto API
// ============================================================================

let encryptionKeyCache: CryptoKey | null = null;

const getEncryptionKey = async (): Promise<CryptoKey> => {
  if (encryptionKeyCache) return encryptionKeyCache;

  const secret = process.env.COOKIE_SECRET;
  if (!secret) {
    throw new Error("COOKIE_SECRET environment variable is required");
  }

  const keyMaterial = new TextEncoder().encode(
    secret.padEnd(32, "0").slice(0, 32),
  );

  encryptionKeyCache = await crypto.subtle.importKey(
    "raw",
    keyMaterial,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );

  return encryptionKeyCache;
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

  const combined = new Uint8Array(12 + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), 12);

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
// REFRESH LOCK - Prevent concurrent refresh attempts
// ============================================================================

const acquireRefreshLock = async (): Promise<boolean> => {
  const cookieStore = await cookies();
  const lock = cookieStore.get(COOKIE_NAMES.REFRESH_LOCK);

  if (lock?.value) {
    const lockTime = parseInt(lock.value, 10);
    const now = Math.floor(Date.now() / 1000);

    // Lock still valid
    if (now - lockTime < REFRESH_LOCK_TTL) {
      return false;
    }
  }

  // Acquire lock
  cookieStore.set(
    COOKIE_NAMES.REFRESH_LOCK,
    String(Math.floor(Date.now() / 1000)),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: REFRESH_LOCK_TTL,
    },
  );

  return true;
};

const releaseRefreshLock = async (): Promise<void> => {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAMES.REFRESH_LOCK, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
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
  retries = 2,
): Promise<TokenResponse | null> => {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(`${baseUrl}/auth/refresh_token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: "no-store",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        return await response.json();
      }

      // Don't retry on 401/403 (invalid refresh token)
      if (response.status === 401 || response.status === 403) {
        return null;
      }

      // Retry on other errors
      if (attempt < retries) {
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * (attempt + 1)),
        );
        continue;
      }

      return null;
    } catch (error) {
      // Don't retry on abort
      if (error instanceof Error && error.name === "AbortError") {
        return null;
      }

      // Retry on network errors
      if (attempt < retries) {
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * (attempt + 1)),
        );
        continue;
      }

      return null;
    }
  }

  return null;
};

const saveCookies = async (tokens: TokenResponse): Promise<void> => {
  const cookieStore = await cookies();
  const now = Math.floor(Date.now() / 1000);
  const maxAge = Math.max(60, tokens.expires_at - now); // Minimum 60s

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

  const expiredOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };

  cookieStore.set(COOKIE_NAMES.ACCESS, "", expiredOptions);
  cookieStore.set(COOKIE_NAMES.REFRESH, "", expiredOptions);
  cookieStore.set(COOKIE_NAMES.EXPIRES, "", expiredOptions);
  cookieStore.set(COOKIE_NAMES.REFRESH_LOCK, "", expiredOptions);
};

const getCacheKey = async (): Promise<string> => {
  // Use refresh token as cache key (stable across access token refreshes)
  const cookieStore = await cookies();
  const encRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;
  return encRefresh || "anonymous";
};

const getValidAccessToken = async (baseUrl: string): Promise<string | null> => {
  // STEP 1: Check in-memory cache (ultra-fast path)
  const cacheKey = await getCacheKey();
  const cached = TokenCache.get(cacheKey);

  if (cached) {
    return cached.accessToken;
  }

  // STEP 2: Read from cookies
  const cookieStore = await cookies();
  const encAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;
  const encExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;

  // No authentication data
  if (!encAccess && !encRefresh && !encExpires) {
    return null;
  }

  // Incomplete cookie set - could be mid-update, wait briefly
  if (!encAccess || !encRefresh || !encExpires) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return null;
  }

  // STEP 3: Decrypt tokens
  const [accessToken, refreshToken, expiresStr] = await Promise.all([
    decrypt(encAccess),
    decrypt(encRefresh),
    decrypt(encExpires),
  ]);

  if (!accessToken || !refreshToken || !expiresStr) {
    return null;
  }

  const expiresAt = parseInt(expiresStr, 10);
  if (isNaN(expiresAt) || expiresAt <= 0) {
    return null;
  }

  // STEP 4: Token still valid - cache and return (fast path)
  if (!isTokenExpired(expiresAt)) {
    TokenCache.set(cacheKey, { accessToken, expiresAt, refreshToken });
    return accessToken;
  }

  // STEP 5: Token expired - attempt refresh with lock
  const lockAcquired = await acquireRefreshLock();

  if (!lockAcquired) {
    // Another request is refreshing, wait and retry once
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Check cache again - the other request might have refreshed
    const newCached = TokenCache.get(cacheKey);
    if (newCached) {
      return newCached.accessToken;
    }

    // Still no token, return null (will trigger re-auth)
    return null;
  }

  try {
    // Attempt refresh
    const newTokens = await refreshAccessToken(refreshToken, baseUrl);

    if (!newTokens) {
      // Refresh failed - clear everything
      TokenCache.invalidate(cacheKey);
      await deleteCookies();
      return null;
    }

    // Refresh successful - save and cache
    await saveCookies(newTokens);
    TokenCache.set(cacheKey, {
      accessToken: newTokens.access_token,
      expiresAt: newTokens.expires_at,
      refreshToken: newTokens.refresh_token,
    });

    return newTokens.access_token;
  } finally {
    // Always release lock
    await releaseRefreshLock();
  }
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
  const cacheKey = await getCacheKey();
  const cached = TokenCache.get(cacheKey);

  if (cached) return true;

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
export const clearTokens = async () => {
  const cacheKey = await getCacheKey();
  TokenCache.invalidate(cacheKey);
  await deleteCookies();
};
export const getTokens = getRawTokens;
export const isAuthenticated = checkAuthenticated;
