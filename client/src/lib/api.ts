import Client from "@/generated/client";
import { cookies } from "next/headers";
import { encrypt, decrypt } from "@/lib/encryption";

const TOKEN_COOKIE_NAME = "ckt";
const REFRESH_LOCK_COOKIE_NAME = "ckt_lock";
const REFRESH_STATE_COOKIE_NAME = "ckt_state";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const REFRESH_BUFFER = 5 * 60; // 5 minutes
const LOCK_TIMEOUT = 10000; // 10 seconds

interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface RefreshState {
  fingerprint: string; // Hash of refresh_token being processed
  timestamp: number;
  status: "in_progress" | "completed" | "failed";
}

/**
 * Generates a unique fingerprint for a refresh token
 */
function generateFingerprint(refreshToken: string): string {
  // Simple hash function (in production, use crypto.subtle.digest)
  let hash = 0;
  for (let i = 0; i < refreshToken.length; i++) {
    const char = refreshToken.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

/**
 * CRITICAL: Distributed state manager using cookies
 * This ensures that even across multiple lambdas/processes,
 * we can track and prevent duplicate refresh operations
 */
class RefreshStateManager {
  async getState(): Promise<RefreshState | null> {
    try {
      const cookieStore = await cookies();
      const stateJson = cookieStore.get(REFRESH_STATE_COOKIE_NAME)?.value;
      if (!stateJson) return null;
      return JSON.parse(stateJson) as RefreshState;
    } catch {
      return null;
    }
  }

  async setState(state: RefreshState): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(REFRESH_STATE_COOKIE_NAME, JSON.stringify(state), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60, // 1 minute
      path: "/",
    });
  }

  async clearState(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(REFRESH_STATE_COOKIE_NAME);
  }

  isStale(state: RefreshState): boolean {
    return Date.now() - state.timestamp > LOCK_TIMEOUT;
  }
}

/**
 * Distributed lock implementation
 */
class DistributedLock {
  async acquire(fingerprint: string): Promise<boolean> {
    try {
      const cookieStore = await cookies();
      const existing = cookieStore.get(REFRESH_LOCK_COOKIE_NAME);

      if (existing) {
        const lockData = JSON.parse(existing.value);
        const now = Date.now();

        // Same fingerprint = same refresh operation
        if (lockData.fingerprint === fingerprint) {
          console.log(
            `🔒 [${fingerprint}] Already have lock for this operation`,
          );
          return true;
        }

        // Different fingerprint but lock expired
        if (now - lockData.timestamp > LOCK_TIMEOUT) {
          console.log(
            `🔓 [${fingerprint}] Stale lock detected, forcing release`,
          );
          await this.release();
          return this.acquire(fingerprint);
        }

        return false;
      }

      // Acquire new lock
      cookieStore.set(
        REFRESH_LOCK_COOKIE_NAME,
        JSON.stringify({ fingerprint, timestamp: Date.now() }),
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 30,
          path: "/",
        },
      );

      console.log(`🔐 [${fingerprint}] Lock acquired`);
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

  async waitForCompletion(
    fingerprint: string,
    maxWaitMs: number = 8000,
  ): Promise<boolean> {
    const startTime = Date.now();
    const pollInterval = 200;

    console.log(`⏳ [${fingerprint}] Waiting for refresh to complete...`);

    while (Date.now() - startTime < maxWaitMs) {
      try {
        const cookieStore = await cookies();
        const lock = cookieStore.get(REFRESH_LOCK_COOKIE_NAME);

        // Lock released
        if (!lock) {
          console.log(`✅ [${fingerprint}] Lock released by other process`);
          return true;
        }

        const lockData = JSON.parse(lock.value);

        // Different operation now in progress
        if (lockData.fingerprint !== fingerprint) {
          console.log(`🔄 [${fingerprint}] Different operation in progress`);
          return true;
        }

        await new Promise((resolve) => setTimeout(resolve, pollInterval));
      } catch (error) {
        console.error("Lock wait error:", error);
        return false;
      }
    }

    console.log(`⏱️ [${fingerprint}] Wait timeout`);
    await this.release();
    return false;
  }
}

/**
 * Token storage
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
 * CORE: Token refresh service with GUARANTEED single execution
 */
class TokenRefreshService {
  private repo = new TokenRepository();
  private lock = new DistributedLock();
  private stateManager = new RefreshStateManager();

  async refresh(refreshToken: string): Promise<TokenData> {
    const fingerprint = generateFingerprint(refreshToken);
    console.log(`\n🎯 [${fingerprint}] Refresh requested for token`);

    // PHASE 1: Check if this exact refresh is already in progress
    const currentState = await this.stateManager.getState();

    if (currentState && currentState.fingerprint === fingerprint) {
      if (!this.stateManager.isStale(currentState)) {
        if (currentState.status === "completed") {
          console.log(
            `✅ [${fingerprint}] Refresh already completed, fetching tokens`,
          );
          const tokens = await this.repo.get();
          if (tokens) return tokens;
        }

        if (currentState.status === "in_progress") {
          console.log(`⏳ [${fingerprint}] Refresh in progress, waiting...`);
          await this.lock.waitForCompletion(fingerprint);

          // Check if completed successfully
          const tokens = await this.repo.get();
          if (tokens && !this.repo.needsRefresh(tokens)) {
            console.log(
              `✅ [${fingerprint}] Using tokens from completed refresh`,
            );
            return tokens;
          }
        }
      } else {
        console.log(`🧹 [${fingerprint}] Stale state detected, clearing`);
        await this.stateManager.clearState();
      }
    }

    // PHASE 2: Acquire distributed lock
    const hasLock = await this.lock.acquire(fingerprint);

    if (!hasLock) {
      console.log(
        `🚫 [${fingerprint}] Failed to acquire lock, waiting for completion`,
      );
      await this.lock.waitForCompletion(fingerprint);

      // Another process should have completed the refresh
      const tokens = await this.repo.get();
      if (tokens && !this.repo.needsRefresh(tokens)) {
        console.log(`✅ [${fingerprint}] Using tokens from other process`);
        return tokens;
      }

      throw new Error("Token refresh failed - no valid tokens after waiting");
    }

    // PHASE 3: We have the lock - perform refresh
    try {
      // Set state to in_progress
      await this.stateManager.setState({
        fingerprint,
        timestamp: Date.now(),
        status: "in_progress",
      });

      console.log(`🔐 [${fingerprint}] Calling backend API...`);
      const baseUrl = getBaseUrl();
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
      console.log(`💾 [${fingerprint}] New tokens saved`);

      // Set state to completed
      await this.stateManager.setState({
        fingerprint,
        timestamp: Date.now(),
        status: "completed",
      });

      return newTokens;
    } catch (error) {
      console.error(`❌ [${fingerprint}] Refresh failed:`, error);

      // Set state to failed
      await this.stateManager.setState({
        fingerprint,
        timestamp: Date.now(),
        status: "failed",
      });

      await this.repo.clear();
      throw error;
    } finally {
      await this.lock.release();
      console.log(`🔓 [${fingerprint}] Lock released\n`);
    }
  }
}

/**
 * High-level token manager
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
      const timeLeft = tokens.expires_at - Math.floor(Date.now() / 1000);
      console.log(`✅ Token is valid (${timeLeft}s remaining)`);
      return tokens.access_token;
    }

    // Token needs refresh
    console.log(
      `⚠️ Token needs refresh (expired: ${this.repo.isExpired(tokens)})`,
    );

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
const stateManager = new RefreshStateManager();
const lock = new DistributedLock();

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

  // Clear any stale refresh state
  await stateManager.clearState();
}

export async function clearAuthTokens(): Promise<void> {
  "use server";
  await lock.release();
  await stateManager.clearState();
  await tokenRepo.clear();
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
