import { cookies } from "next/headers";
import { decrypt, encrypt } from "@/lib/encryption";
import Client from "@/generated/client";
import { NextRequest, NextResponse } from "next/server";

/**
 * @file wrapper.ts
 * @description Centralized authentication management for Next.js Server Components.
 * Handles encrypted cookie storage, token refreshing, caching, and API client instantiation.
 */

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIG = {
  /** Name of the cookie storing the encrypted token data */
  COOKIE_NAME: "ckt",
  /** Cookie max age in seconds (14 days) */
  MAX_AGE: 1209600,
  /** Environment check for secure cookie attributes */
  IS_PROD: process.env.NODE_ENV === "production",
  /** Backend API URL */
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  /** Time (in seconds) before actual expiry to trigger proactive refresh */
  EXPIRY_BUFFER_SECONDS: 30,
  /** In-memory cache duration (5 seconds) to reduce decryption overhead per request */
  CACHE_TTL_MS: 5000,
} as const;

// ============================================================================
// TYPES
// ============================================================================

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number; // Unix timestamp in seconds
}

interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

// ============================================================================
// CUSTOM ERRORS
// ============================================================================

export class AuthenticationError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class TokenRefreshError extends Error {
  constructor(message = "Failed to refresh token") {
    super(message);
    this.name = "TokenRefreshError";
  }
}

// ============================================================================
// IN-MEMORY CACHE
// ============================================================================

/**
 * Short-lived in-memory cache to prevent repeated decryption/cookie-access
 * within the same request cycle or concurrent server actions.
 */
class TokenCache {
  private cachedTokens: TokenData | null = null;
  private cacheTimestamp: number = 0;

  set(tokens: TokenData): void {
    this.cachedTokens = tokens;
    this.cacheTimestamp = Date.now();
  }

  get(): TokenData | null {
    if (!this.cachedTokens) return null;

    const age = Date.now() - this.cacheTimestamp;
    if (age >= CONFIG.CACHE_TTL_MS) {
      this.clear();
      return null;
    }

    return this.cachedTokens;
  }

  clear(): void {
    this.cachedTokens = null;
    this.cacheTimestamp = 0;
  }
}

// ============================================================================
// TOKEN REPOSITORY
// ============================================================================

/**
 * Handles the persistence of tokens.
 * Abstracts the logic of encryption, cookie storage, and in-memory caching.
 */
class TokenRepository {
  constructor(private cache: TokenCache) {}

  /**
   * Retrieves the current token data.
   * Priority: Memory Cache -> Encrypted Cookie.
   */
  async get(): Promise<TokenData | null> {
    const cached = this.cache.get();
    if (cached) return cached;

    const cookieStore = await cookies();
    const encrypted = cookieStore.get(CONFIG.COOKIE_NAME)?.value;
    if (!encrypted) return null;

    try {
      const data = await decrypt(encrypted);

      if (!this.isValidTokenData(data)) {
        return null;
      }

      const tokens = data as TokenData;
      this.cache.set(tokens);
      return tokens;
    } catch (error) {
      // If decryption fails, the cookie is likely tampered with or old.
      return null;
    }
  }

  /**
   * Encrypts and saves token data to httpOnly cookies and updates local cache.
   */
  async set(tokens: TokenData): Promise<void> {
    const now = Math.floor(Date.now() / 1000);

    if (
      !tokens.access_token ||
      !tokens.refresh_token ||
      tokens.expires_at <= now
    ) {
      throw new Error("Invalid token data: missing fields or already expired");
    }

    const cookieStore = await cookies();
    const encrypted = await encrypt(tokens);

    cookieStore.set(CONFIG.COOKIE_NAME, encrypted, {
      httpOnly: true,
      secure: CONFIG.IS_PROD,
      sameSite: "lax",
      maxAge: CONFIG.MAX_AGE,
      path: "/",
    });

    this.cache.set(tokens);
  }

  /**
   * Removes tokens from cookies and cache.
   */
  async clear(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(CONFIG.COOKIE_NAME);
    this.cache.clear();
  }

  /**
   * Type guard to ensure decrypted data matches TokenData interface.
   */
  private isValidTokenData(data: unknown): data is TokenData {
    if (typeof data !== "object" || !data) return false;
    const d = data as Record<string, unknown>;
    return (
      typeof d.access_token === "string" &&
      typeof d.refresh_token === "string" &&
      typeof d.expires_at === "number"
    );
  }

  /**
   * Checks if the token is within the "safe buffer" window before expiry.
   */
  isExpiringSoon(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at - now <= CONFIG.EXPIRY_BUFFER_SECONDS;
  }

  /**
   * Checks if the token has already passed its expiration time.
   */
  isExpired(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at <= now;
  }
}

// ============================================================================
// TOKEN REFRESH SERVICE
// ============================================================================

/**
 * Manages API calls to refresh tokens.
 * Implements "Request Deduplication" to prevent multiple concurrent requests
 * from firing multiple refresh calls simultaneously.
 */
class TokenRefreshService {
  private refreshPromise: Promise<TokenData> | null = null;

  constructor(private repo: TokenRepository) {}

  async refresh(currentRefreshToken: string): Promise<TokenData> {
    // If a refresh is already in progress, return that existing promise
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.executeRefresh(currentRefreshToken).finally(
      () => {
        // Clear the promise reference once complete (success or fail)
        this.refreshPromise = null;
      },
    );

    return this.refreshPromise;
  }

  private async executeRefresh(refreshToken: string): Promise<TokenData> {
    try {
      // Note: We use an unauthenticated client here to hit the refresh endpoint
      const client = new Client(CONFIG.BASE_URL, {});
      const response = await client.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      const newTokens: TokenData = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      };

      await this.repo.set(newTokens);
      return newTokens;
    } catch (error) {
      // If refresh fails (e.g., refresh token invalid), log user out
      await this.repo.clear();
      throw new TokenRefreshError(
        error instanceof Error ? error.message : "Unknown refresh error",
      );
    }
  }
}

// ============================================================================
// SINGLETON INSTANCES
// ============================================================================

const tokenCache = new TokenCache();
const tokenRepository = new TokenRepository(tokenCache);
const tokenRefreshService = new TokenRefreshService(tokenRepository);

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Safely decodes a JWT payload without verifying signature (client-side style decode).
 */
export function decodeTokenPayload(
  token: string,
): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payload = parts[1];
    // Replace URL-safe characters and decode
    const decoded = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

// ============================================================================
// PUBLIC SERVER ACTIONS / EXPORTS
// ============================================================================

/**
 * Server Action: Stores authentication tokens securely.
 */
export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  "use server";
  await tokenRepository.set({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

/**
 * Server Action: Helper to store tokens directly from an API Auth Response object.
 */
export async function storeAuthResponse(response: AuthResponse): Promise<void> {
  "use server";
  await storeAuthTokens(
    response.access_token,
    response.refresh_token,
    response.expires_at,
  );
}

/**
 * Server Action: Clears all authentication data (Logout).
 */
export async function clearAuthTokens(): Promise<void> {
  "use server";
  await tokenRepository.clear();
}

/**
 * Server Action: Checks if the user is authenticated.
 * @description Automatically attempts to refresh the token if it is expired or expiring soon.
 * @returns {Promise<boolean>} True if valid (or successfully refreshed), False otherwise.
 */
export async function isAuthenticated(): Promise<boolean> {
  "use server";

  const tokens = await tokenRepository.get();
  if (!tokens) return false;

  if (!tokens.refresh_token) {
    await clearAuthTokens();
    return false;
  }

  // Check for expiration or "near expiration" to trigger proactive refresh
  if (
    tokenRepository.isExpired(tokens) ||
    tokenRepository.isExpiringSoon(tokens)
  ) {
    try {
      await tokenRefreshService.refresh(tokens.refresh_token);
      return true;
    } catch (error) {
      console.error("Failed to refresh token in isAuthenticated:", error);
      await clearAuthTokens();
      return false;
    }
  }

  return true;
}

/**
 * Server Action: Returns raw token data. Use cautiously.
 */
export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return tokenRepository.get();
}

/**
 * Server Action: Extracts user ID and expiration from the stored access token.
 */
export async function getCurrentUserFromToken(): Promise<{
  userId: string;
  expiresAt: number;
} | null> {
  "use server";
  const tokens = await tokenRepository.get();
  if (!tokens) return null;

  const payload = decodeTokenPayload(tokens.access_token);
  if (!payload) return null;

  return {
    userId: payload.sub as string,
    expiresAt: tokens.expires_at,
  };
}

/**
 * Server Action: Factory function to create a typed API Client.
 * @param mode - 'public' for no auth, 'private' for attaching Bearer token.
 * @throws {AuthenticationError} If mode is private but no tokens exist.
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  "use server";

  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  const tokens = await tokenRepository.get();
  if (!tokens) {
    throw new AuthenticationError("No authentication tokens found");
  }

  return new Client(CONFIG.BASE_URL, { auth: tokens.access_token });
}

/**
 * Server Action: Manually triggers a token refresh.
 */
export async function forceTokenRefresh(): Promise<void> {
  "use server";
  const tokens = await tokenRepository.get();
  if (!tokens) {
    throw new AuthenticationError("No tokens to refresh");
  }
  await tokenRefreshService.refresh(tokens.refresh_token);
}

/**
 * Server Action: Returns seconds remaining until token expiry.
 */
export async function getTokenTimeToExpiry(): Promise<number | null> {
  "use server";
  const tokens = await tokenRepository.get();
  if (!tokens) return null;

  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, tokens.expires_at - now);
}
