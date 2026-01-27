// =============================================================================
// 1. TYPES, CONFIG & ERRORS
// =============================================================================

import Client from "@/generated/client";
import { cookies } from "next/headers";
import { encrypt, decrypt } from "@/lib/encryption";

/**
 * Centralized Configuration
 */
const CONFIG = {
  COOKIE_NAME: "ckt",
  MAX_AGE: 60 * 60 * 24 * 7, // 7 days
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  IS_PROD: process.env.NODE_ENV === "production",
} as const;

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

/**
 * Custom Error Classes
 */
export class AuthenticationError extends Error {
  constructor(message = "Authentication failed") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class TokenRefreshError extends Error {
  constructor(message = "Failed to refresh session") {
    super(message);
    this.name = "TokenRefreshError";
  }
}

// =============================================================================
// 2. INFRASTRUCTURE (Storage & Concurrency)
// =============================================================================

/**
 * Token Repository
 * Handles cookie storage, encryption, and data validation.
 */
class TokenRepository {
  async get(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encrypted = cookieStore.get(CONFIG.COOKIE_NAME)?.value;
      if (!encrypted) return null;

      const data = await decrypt(encrypted);

      // Runtime validation to ensure decrypted data is safe to use
      if (
        typeof data !== "object" ||
        !data ||
        typeof data.access_token !== "string" ||
        typeof data.refresh_token !== "string" ||
        typeof data.expires_at !== "number"
      ) {
        console.warn("[TokenRepo] Invalid token structure detected.");
        return null;
      }

      return data as TokenData;
    } catch (error) {
      console.error("[TokenRepo] Get error:", error);
      return null;
    }
  }

  async set(tokens: TokenData): Promise<void> {
    const now = Math.floor(Date.now() / 1000);

    if (
      !tokens.access_token ||
      !tokens.refresh_token ||
      tokens.expires_at <= now
    ) {
      throw new Error("Cannot set token: Invalid or expired data provided.");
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
  }

  async clear(): Promise<void> {
    try {
      const cookieStore = await cookies();
      cookieStore.delete(CONFIG.COOKIE_NAME);
    } catch (error) {
      console.error("[TokenRepo] Clear error:", error);
    }
  }

  isExpired(tokens: TokenData): boolean {
    // Buffer of 30 seconds to account for clock drift/network latency
    const buffer = 30;
    return Math.floor(Date.now() / 1000) >= tokens.expires_at - buffer;
  }
}

/**
 * Async Mutex with Cleanup
 */
class AsyncMutex {
  private _locked = false;
  private _resolvers: Array<() => void> = [];

  async acquire(): Promise<() => void> {
    // eslint-disable-next-line no-constant-condition
    while (this._locked) {
      await new Promise<void>((resolve) => this._resolvers.push(resolve));
    }
    this._locked = true;
    return () => this.release();
  }

  private release() {
    if (this._resolvers.length > 0) {
      const resolve = this._resolvers.shift()!;
      resolve();
    } else {
      this._locked = false;
    }
  }

  isLocked(): boolean {
    return this._locked;
  }
}

/**
 * Lock Manager
 * Singleton to manage locks across different refresh tokens.
 */
class LockManager {
  private static instance: LockManager;
  private locks = new Map<string, AsyncMutex>();

  private constructor() {}

  static getInstance(): LockManager {
    if (!LockManager.instance) {
      LockManager.instance = new LockManager();
    }
    return LockManager.instance;
  }

  async acquire(key: string): Promise<() => void> {
    let mutex = this.locks.get(key);
    if (!mutex) {
      mutex = new AsyncMutex();
      this.locks.set(key, mutex);
    }
    return mutex.acquire();
  }

  cleanup(key: string) {
    const mutex = this.locks.get(key);
    if (mutex && !mutex.isLocked()) {
      this.locks.delete(key);
    }
  }
}

// =============================================================================
// 3. SERVICE LAYER (Business Logic)
// =============================================================================

/**
 * Token Refresh Service
 * Handles the logic of refreshing tokens using the API.
 */
class TokenRefreshService {
  private repo: TokenRepository;
  private lockManager: LockManager;

  constructor(repo: TokenRepository, lockManager: LockManager) {
    this.repo = repo;
    this.lockManager = lockManager;
  }

  async refresh(currentRefreshToken: string): Promise<TokenData> {
    const fingerprint = this.hashToken(currentRefreshToken);
    const release = await this.lockManager.acquire(fingerprint);

    try {
      // Double-Checked Locking Pattern
      const latestTokens = await this.repo.get();
      if (latestTokens && !this.repo.isExpired(latestTokens)) {
        // Token refreshed by another request while we waited
        return latestTokens;
      }

      // API Refresh
      const client = new Client(CONFIG.BASE_URL, {});
      const response = await client.authentication.RefreshToken({
        refresh_token: currentRefreshToken,
      });

      const newTokens: TokenData = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      };

      await this.repo.set(newTokens);
      return newTokens;
    } catch (error) {
      console.error("[RefreshService] API Error:", error);
      await this.repo.clear();
      throw new TokenRefreshError("Unable to refresh session");
    } finally {
      release();
      this.lockManager.cleanup(fingerprint);
    }
  }

  private hashToken(token: string): string {
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      const char = token.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }
}

/**
 * Auth Manager
 * Orchestrates retrieval and refresh.
 */
class AuthManager {
  private repo: TokenRepository;
  private refreshService: TokenRefreshService;

  constructor(repo: TokenRepository, refreshService: TokenRefreshService) {
    this.repo = repo;
    this.refreshService = refreshService;
  }

  async getValidToken(): Promise<string> {
    const tokens = await this.repo.get();

    if (!tokens) {
      throw new AuthenticationError("No session found");
    }

    if (!this.repo.isExpired(tokens)) {
      return tokens.access_token;
    }

    // Token expired: trigger refresh
    try {
      const refreshedTokens = await this.refreshService.refresh(
        tokens.refresh_token,
      );
      return refreshedTokens.access_token;
    } catch (error) {
      if (error instanceof TokenRefreshError) {
        throw error;
      }
      throw new AuthenticationError("Session expired. Please login again.");
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.getValidToken();
      return true;
    } catch {
      return false;
    }
  }
}

// =============================================================================
// 4. DEPENDENCY INJECTION & SINGLETONS
// =============================================================================

const tokenRepo = new TokenRepository();
const lockManager = LockManager.getInstance();
const tokenRefreshService = new TokenRefreshService(tokenRepo, lockManager);
const authManager = new AuthManager(tokenRepo, tokenRefreshService);

// =============================================================================
// 5. PUBLIC API (Factories & Server Actions)
// =============================================================================

// --- Client / Server API Factories ---

/**
 * Create API Client for Server-Side usage
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  try {
    const token = await authManager.getValidToken();
    return new Client(CONFIG.BASE_URL, { auth: token });
  } catch (error) {
    throw new AuthenticationError("Unauthorized");
  }
}

/**
 * Create API Client for Client-Side usage
 */
export function createClientApi(mode: "public" | "private" = "public"): Client {
  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  return new Client(CONFIG.BASE_URL, {
    auth: async () => {
      try {
        // Calls the server action defined below
        const token = await getValidAccessToken();
        if (!token) throw new Error("No token");
        return token;
      } catch (e) {
        throw new AuthenticationError("Session expired");
      }
    },
  });
}

// --- Required Server Actions (Called from Client Components) ---

/**
 * Get Valid Access Token
 * Helper used by createClientApi
 */
async function getValidAccessToken(): Promise<string | null> {
  "use server";
  try {
    return await authManager.getValidToken();
  } catch {
    return null;
  }
}

/**
 * Store Auth Tokens
 * Saves provided tokens to the HTTP-only cookie.
 */
export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  "use server";
  await tokenRepo.set({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

/**
 * Clear Auth Tokens
 * Removes the session cookie.
 */
export async function clearAuthTokens(): Promise<void> {
  "use server";
  await tokenRepo.clear();
}

/**
 * Is Authenticated
 * Checks if the current session is valid (and triggers refresh if needed).
 */
export async function isAuthenticated(): Promise<boolean> {
  "use server";
  return authManager.isAuthenticated();
}

/**
 * Get Auth Tokens
 * Retrieves the raw token data from storage.
 */
export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return tokenRepo.get();
}
