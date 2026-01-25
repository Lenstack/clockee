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

// In-memory lock to prevent concurrent refresh attempts
const activeRefreshes = new Map<string, Promise<TokenData>>();

/**
 * Refresh Lock Manager (best-effort coordination via cookie for concurrent Server Actions)
 */
class RefreshLockManager {
  async acquireLock(): Promise<boolean> {
    const cookieStore = await cookies();
    const existingLock = cookieStore.get(REFRESH_LOCK_COOKIE_NAME);

    if (existingLock) {
      const lockTime = parseInt(existingLock.value);
      const now = Date.now();
      if (now - lockTime > LOCK_TIMEOUT) {
        await this.releaseLock();
        return this.acquireLock();
      }
      return false;
    }

    cookieStore.set(REFRESH_LOCK_COOKIE_NAME, Date.now().toString(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30,
      path: "/",
    });
    return true;
  }

  async releaseLock(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(REFRESH_LOCK_COOKIE_NAME);
  }

  async waitForLock(maxRetries: number = 10): Promise<void> {
    let retries = 0;
    while (retries < maxRetries) {
      const cookieStore = await cookies();
      if (!cookieStore.get(REFRESH_LOCK_COOKIE_NAME)) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
      retries++;
    }
    await this.releaseLock();
  }
}

/**
 * Token Repository
 */
class TokenRepository {
  async getTokens(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encryptedTokens = cookieStore.get(TOKEN_COOKIE_NAME)?.value;
      if (!encryptedTokens) return null;

      const tokens: TokenData = await decrypt(encryptedTokens);
      if (!tokens.access_token || !tokens.refresh_token) {
        await this.clearTokens();
        return null;
      }
      return tokens;
    } catch (error) {
      console.error("Error getting tokens:", error);
      await this.clearTokens();
      return null;
    }
  }

  async setTokens(tokens: TokenData): Promise<void> {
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

  async clearTokens(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(TOKEN_COOKIE_NAME);
  }

  isExpired(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at <= now;
  }

  needsRefresh(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at - now < REFRESH_BUFFER;
  }
}

/**
 * Token Refresh Service (used only in Server Actions – cookie mutation allowed)
 */
class TokenRefreshService {
  public lockManager = new RefreshLockManager();
  private tokenRepository = new TokenRepository();

  async refreshTokens(
    refreshToken: string,
    baseUrl: string,
  ): Promise<TokenData> {
    // FIRST: Check in-memory cache (fastest)
    const existingRefresh = activeRefreshes.get(refreshToken);
    if (existingRefresh) {
      console.log("🔄 Reusing existing refresh promise (in-memory)");
      return existingRefresh;
    }

    // SECOND: Try to acquire cookie-based lock (cross-request coordination)
    const hasLock = await this.lockManager.acquireLock();

    if (!hasLock) {
      console.log("⏳ Waiting for other process to finish refresh...");
      await this.lockManager.waitForLock();

      // Check if tokens were refreshed by the other process
      const tokens = await this.tokenRepository.getTokens();
      if (tokens && !this.tokenRepository.needsRefresh(tokens)) {
        console.log("✅ Using tokens refreshed by other process");
        return tokens;
      }

      throw new Error("Token refresh conflict – please retry");
    }

    // We have the lock, create and store the refresh promise
    console.log("🆕 Starting new refresh (acquired lock)");
    const refreshPromise = this._performRefresh(refreshToken, baseUrl);
    activeRefreshes.set(refreshToken, refreshPromise);

    try {
      const result = await refreshPromise;
      return result;
    } catch (error) {
      throw error;
    } finally {
      // Clean up
      await this.lockManager.releaseLock();
      setTimeout(() => {
        activeRefreshes.delete(refreshToken);
      }, 1000);
    }
  }

  private async _performRefresh(
    refreshToken: string,
    baseUrl: string,
  ): Promise<TokenData> {
    try {
      const client = new Client(baseUrl, {});
      const response = await client.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      const newTokens: TokenData = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      };

      await this.tokenRepository.setTokens(newTokens);
      console.log("💾 Tokens refreshed and saved");
      return newTokens;
    } catch (error) {
      console.error("❌ Token refresh failed:", error);
      await this.tokenRepository.clearTokens();
      throw error;
    }
  }
}

/**
 * API Client Factory
 */
class ApiClientFactory {
  private tokenRepository = new TokenRepository();
  private refreshService = new TokenRefreshService();

  async createServerClient(
    mode: "public" | "private" = "public",
  ): Promise<Client> {
    const baseUrl = getBaseUrl();

    if (mode === "public") {
      return new Client(baseUrl, {});
    }

    let tokens = await this.tokenRepository.getTokens();
    if (!tokens) {
      throw new Error("Authentication required");
    }

    // Check if token needs refresh
    if (
      this.tokenRepository.isExpired(tokens) ||
      this.tokenRepository.needsRefresh(tokens)
    ) {
      // Try to acquire lock
      const hasLock = await this.refreshService.lockManager.acquireLock();

      if (!hasLock) {
        // Another process is refreshing, wait for it
        await this.refreshService.lockManager.waitForLock();

        // Get the refreshed tokens
        tokens = await this.tokenRepository.getTokens();
        if (!tokens) {
          throw new Error("Authentication required");
        }

        // Check if refresh was successful
        if (
          !this.tokenRepository.isExpired(tokens) &&
          !this.tokenRepository.needsRefresh(tokens)
        ) {
          return new Client(baseUrl, { auth: tokens.access_token });
        }

        // If still needs refresh, throw error to avoid retry storm
        throw new Error("Session expired - please sign in again");
      }

      // We have the lock, proceed with refresh
      try {
        const refreshedTokens = await this.refreshService.refreshTokens(
          tokens.refresh_token,
          baseUrl,
        );
        return new Client(baseUrl, { auth: refreshedTokens.access_token });
      } catch (error) {
        // Refresh failed, clear tokens and throw
        await this.tokenRepository.clearTokens();
        throw new Error("Session expired - please sign in again");
      }
    }

    // Token is still valid and not expiring soon
    return new Client(baseUrl, { auth: tokens.access_token });
  }

  createClientApi(mode: "public" | "private" = "public"): Client {
    const baseUrl = getBaseUrl();

    if (mode === "public") {
      return new Client(baseUrl, {});
    }

    // Client-side: proactive refresh via Server Action (cookie mutation allowed)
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
}

/**
 * Exported helpers
 */
const factory = new ApiClientFactory();

export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  return factory.createServerClient(mode);
}

export function createClientApi(mode: "public" | "private" = "public"): Client {
  return factory.createClientApi(mode);
}

export async function getValidAccessToken(): Promise<string | null> {
  "use server";
  const repo = new TokenRepository();
  const refreshService = new TokenRefreshService();

  const tokens = await repo.getTokens();
  if (!tokens) return null;

  // If expired, try to refresh
  if (repo.isExpired(tokens) || repo.needsRefresh(tokens)) {
    try {
      const baseUrl = getBaseUrl();
      const refreshed = await refreshService.refreshTokens(
        tokens.refresh_token,
        baseUrl,
      );
      return refreshed.access_token;
    } catch (error) {
      console.error("Token refresh failed in server action:", error);
      await repo.clearTokens();
      return null;
    }
  }

  return tokens.access_token;
}

export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  "use server";
  const repo = new TokenRepository();
  await repo.setTokens({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

export async function clearAuthTokens(): Promise<void> {
  "use server";
  const repo = new TokenRepository();
  const lockManager = new RefreshLockManager();
  await lockManager.releaseLock();
  await repo.clearTokens();
}

export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  const repo = new TokenRepository();
  return repo.getTokens();
}

export async function isAuthenticated(): Promise<boolean> {
  "use server";
  const repo = new TokenRepository();
  const refreshService = new TokenRefreshService();

  const tokens = await repo.getTokens();
  if (!tokens) return false;

  // If not expired, authenticated
  if (!repo.isExpired(tokens)) return true;

  // If expired, try refresh
  try {
    const baseUrl = getBaseUrl();
    await refreshService.refreshTokens(tokens.refresh_token, baseUrl);
    return true;
  } catch {
    await repo.clearTokens();
    return false;
  }
}

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}
