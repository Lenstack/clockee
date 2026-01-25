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
 * Refresh Lock Manager
 * Uses cookies to coordinate refresh across requests (best-effort in serverless).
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
        return this.acquireLock(); // retry after forced release
      }
      return false;
    }

    // Set new lock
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
    // Force release if still locked after retries
    await this.releaseLock();
  }
}

/**
 * Token Validation Strategy
 */
interface TokenValidationStrategy {
  isValid(tokens: TokenData): boolean;
  needsRefresh(tokens: TokenData): boolean;
}

class DefaultTokenValidationStrategy implements TokenValidationStrategy {
  isValid(tokens: TokenData): boolean {
    if (!tokens.access_token || !tokens.refresh_token || !tokens.expires_at) {
      return false;
    }
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at > now;
  }

  needsRefresh(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = tokens.expires_at - now;
    return timeUntilExpiry < REFRESH_BUFFER;
  }
}

/**
 * Token Repository
 */
class TokenRepository {
  private validationStrategy = new DefaultTokenValidationStrategy();

  async getTokens(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encryptedTokens = cookieStore.get(TOKEN_COOKIE_NAME)?.value;
      if (!encryptedTokens) return null;

      const tokens: TokenData = await decrypt(encryptedTokens);
      if (!this.validationStrategy.isValid(tokens)) {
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
    if (!this.validationStrategy.isValid(tokens)) {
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

  needsRefresh(tokens: TokenData): boolean {
    return this.validationStrategy.needsRefresh(tokens);
  }
}

/**
 * Token Refresh Service
 */
class TokenRefreshService {
  private lockManager = new RefreshLockManager();
  private tokenRepository = new TokenRepository();

  async refreshTokens(
    refreshToken: string,
    baseUrl: string,
  ): Promise<TokenData> {
    const hasLock = await this.lockManager.acquireLock();

    if (!hasLock) {
      await this.lockManager.waitForLock();
      const tokens = await this.tokenRepository.getTokens();
      if (!tokens) {
        throw new Error("Authentication required");
      }
      if (!this.tokenRepository.needsRefresh(tokens)) {
        return tokens;
      }
      // If we get here, the previous refresh likely failed → force re-login
      throw new Error("Token refresh failed");
    }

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
      return newTokens;
    } catch (error) {
      console.error("Token refresh failed:", error);
      await this.tokenRepository.clearTokens();
      throw error;
    } finally {
      await this.lockManager.releaseLock();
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

    const tokens = await this.tokenRepository.getTokens();
    if (!tokens) {
      throw new Error("No authentication tokens found");
    }

    // Always use dynamic async auth → checks & refreshes proactively before EVERY request
    return new Client(baseUrl, {
      auth: async () => {
        let currentTokens = await this.tokenRepository.getTokens();
        if (!currentTokens) {
          throw new Error("Authentication required");
        }

        if (this.tokenRepository.needsRefresh(currentTokens)) {
          currentTokens = await this.refreshService.refreshTokens(
            currentTokens.refresh_token,
            baseUrl,
          );
        }
        console.log("Access token:", currentTokens.access_token);
        return currentTokens.access_token;
      },
    });
  }

  createClientApi(mode: "public" | "private" = "public"): Client {
    const baseUrl = getBaseUrl();

    if (mode === "public") {
      return new Client(baseUrl, {});
    }

    // Client-side uses server action to get/refresh token before every request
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

  if (repo.needsRefresh(tokens)) {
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

  if (!repo.needsRefresh(tokens)) return true;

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
