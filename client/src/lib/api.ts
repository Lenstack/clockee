import Client from "@/generated/client";
import { cookies } from "next/headers";
import { encrypt, decrypt } from "@/lib/encryption";

const TOKEN_COOKIE_NAME = "ckt";
const REFRESH_LOCK_COOKIE_NAME = "ckt_lock";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const REFRESH_BUFFER = 5 * 60; // 5 minutes
const LOCK_TIMEOUT = 10000; // 10 seconds

interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

/**
 * SINGLETON: In-memory refresh coordination
 * Critical: This prevents duplicate refresh calls within the same Node.js process
 */
class RefreshCoordinator {
  private static instance: RefreshCoordinator;
  private activeRefreshes = new Map<string, Promise<TokenData>>();

  private constructor() {}

  static getInstance(): RefreshCoordinator {
    if (!RefreshCoordinator.instance) {
      RefreshCoordinator.instance = new RefreshCoordinator();
    }
    return RefreshCoordinator.instance;
  }

  async executeRefresh(
    key: string,
    refreshFn: () => Promise<TokenData>,
  ): Promise<TokenData> {
    // Check if refresh is already in progress
    const existing = this.activeRefreshes.get(key);
    if (existing) {
      console.log(`🔄 [${key.slice(-8)}] Reusing in-flight refresh`);
      return existing;
    }

    // Start new refresh
    console.log(`🆕 [${key.slice(-8)}] Starting new refresh`);
    const promise = refreshFn()
      .then((result) => {
        console.log(`✅ [${key.slice(-8)}] Refresh completed`);
        return result;
      })
      .catch((error) => {
        console.error(`❌ [${key.slice(-8)}] Refresh failed:`, error);
        throw error;
      })
      .finally(() => {
        // Cleanup after 2 seconds to catch any stragglers
        setTimeout(() => {
          this.activeRefreshes.delete(key);
          console.log(`🧹 [${key.slice(-8)}] Cleaned up refresh promise`);
        }, 2000);
      });

    this.activeRefreshes.set(key, promise);
    return promise;
  }

  clear(key: string): void {
    this.activeRefreshes.delete(key);
  }
}

/**
 * Cookie-based distributed lock for cross-request coordination
 */
class DistributedLock {
  async acquire(): Promise<boolean> {
    try {
      const cookieStore = await cookies();
      const existing = cookieStore.get(REFRESH_LOCK_COOKIE_NAME);

      if (existing) {
        const lockTime = parseInt(existing.value, 10);
        const now = Date.now();

        // Lock expired, force release
        if (now - lockTime > LOCK_TIMEOUT) {
          console.log("🔓 Lock expired, forcing release");
          await this.release();
          return this.acquire();
        }

        return false;
      }

      // Acquire lock
      cookieStore.set(REFRESH_LOCK_COOKIE_NAME, Date.now().toString(), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30,
        path: "/",
      });

      return true;
    } catch (error) {
      console.error("Lock acquire error:", error);
      return false;
    }
  }

  async release(): Promise<void> {
    try {
      const cookieStore = await cookies();
      cookieStore.delete(REFRESH_LOCK_COOKIE_NAME);
    } catch (error) {
      console.error("Lock release error:", error);
    }
  }

  async waitForRelease(maxWaitMs: number = 5000): Promise<boolean> {
    const startTime = Date.now();
    const pollInterval = 100;

    while (Date.now() - startTime < maxWaitMs) {
      try {
        const cookieStore = await cookies();
        if (!cookieStore.get(REFRESH_LOCK_COOKIE_NAME)) {
          return true;
        }
        await new Promise((resolve) => setTimeout(resolve, pollInterval));
      } catch (error) {
        console.error("Lock wait error:", error);
        return false;
      }
    }

    // Timeout: force release
    console.log("⏱️ Lock wait timeout, forcing release");
    await this.release();
    return false;
  }
}

/**
 * Token storage and validation
 */
class TokenRepository {
  async get(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encrypted = cookieStore.get(TOKEN_COOKIE_NAME)?.value;

      if (!encrypted) return null;

      const tokens: TokenData = await decrypt(encrypted);

      if (!tokens.access_token || !tokens.refresh_token) {
        await this.clear();
        return null;
      }

      return tokens;
    } catch (error) {
      console.error("Token get error:", error);
      await this.clear();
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
      throw new Error("Invalid token data");
    }

    const cookieStore = await cookies();
    const encrypted = await encrypt(tokens);

    cookieStore.set(TOKEN_COOKIE_NAME, encrypted, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: MAX_AGE,
      path: "/",
    });
  }

  async clear(): Promise<void> {
    try {
      const cookieStore = await cookies();
      cookieStore.delete(TOKEN_COOKIE_NAME);
    } catch (error) {
      console.error("Token clear error:", error);
    }
  }

  isExpired(tokens: TokenData): boolean {
    return Math.floor(Date.now() / 1000) >= tokens.expires_at;
  }

  needsRefresh(tokens: TokenData): boolean {
    return tokens.expires_at - Math.floor(Date.now() / 1000) < REFRESH_BUFFER;
  }
}

/**
 * Core refresh logic with dual-layer locking
 */
class TokenRefreshService {
  private repo = new TokenRepository();
  private lock = new DistributedLock();
  private coordinator = RefreshCoordinator.getInstance();

  async refresh(refreshToken: string): Promise<TokenData> {
    const baseUrl = getBaseUrl();
    const key = `refresh:${refreshToken}`;

    // LAYER 1: In-memory coordination (same process)
    return this.coordinator.executeRefresh(key, async () => {
      // LAYER 2: Distributed lock (cross-request)
      return this.performLockedRefresh(refreshToken, baseUrl);
    });
  }

  private async performLockedRefresh(
    refreshToken: string,
    baseUrl: string,
  ): Promise<TokenData> {
    const hasLock = await this.lock.acquire();

    if (!hasLock) {
      console.log("⏳ Lock held by another process, waiting...");
      const released = await this.lock.waitForRelease();

      if (released) {
        // Check if other process completed refresh
        const tokens = await this.repo.get();
        if (tokens && !this.repo.needsRefresh(tokens)) {
          console.log("✅ Using tokens from other process");
          return tokens;
        }
      }

      throw new Error("Token refresh coordination failed");
    }

    // We have the lock, perform refresh
    try {
      console.log("🔐 Lock acquired, calling backend...");
      const client = new Client(baseUrl, {});
      const response = await client.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      const newTokens: TokenData = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      };

      await this.repo.set(newTokens);
      console.log("💾 New tokens saved");

      return newTokens;
    } catch (error) {
      console.error("❌ Backend refresh failed:", error);
      await this.repo.clear();
      throw error;
    } finally {
      await this.lock.release();
      console.log("🔓 Lock released");
    }
  }
}

/**
 * High-level token access with auto-refresh
 */
class TokenManager {
  private repo = new TokenRepository();
  private refreshService = new TokenRefreshService();

  async getValidToken(): Promise<string> {
    const tokens = await this.repo.get();

    if (!tokens) {
      throw new Error("Authentication required");
    }

    // Token is valid and fresh
    if (!this.repo.isExpired(tokens) && !this.repo.needsRefresh(tokens)) {
      return tokens.access_token;
    }

    // Token expired or needs refresh
    try {
      const refreshed = await this.refreshService.refresh(tokens.refresh_token);
      return refreshed.access_token;
    } catch (error) {
      await this.repo.clear();
      throw new Error("Session expired - please sign in again");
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

/**
 * Singleton instances
 */
const tokenManager = new TokenManager();
const tokenRepo = new TokenRepository();

/**
 * Public API
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  const token = await tokenManager.getValidToken();
  return new Client(baseUrl, { auth: token });
}

export function createClientApi(mode: "public" | "private" = "public"): Client {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  return new Client(baseUrl, {
    auth: async () => {
      const token = await getValidAccessToken();
      if (!token) {
        throw new Error("Authentication required");
      }
      return token;
    },
  });
}

export async function getValidAccessToken(): Promise<string | null> {
  "use server";
  try {
    return await tokenManager.getValidToken();
  } catch {
    return null;
  }
}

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

export async function clearAuthTokens(): Promise<void> {
  "use server";
  const lock = new DistributedLock();
  await lock.release();
  await tokenRepo.clear();

  // Clear in-memory state
  const coordinator = RefreshCoordinator.getInstance();
  const tokens = await tokenRepo.get();
  if (tokens) {
    coordinator.clear(`refresh:${tokens.refresh_token}`);
  }
}

export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return tokenRepo.get();
}

export async function isAuthenticated(): Promise<boolean> {
  "use server";
  return tokenManager.isAuthenticated();
}

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}
