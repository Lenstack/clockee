import { cookies } from "next/headers";
import { decrypt, encrypt } from "@/lib/encryption";
import Client from "@/generated/client";

const CONFIG = {
  COOKIE_NAME: "ckt",
  MAX_AGE: 1209600, // 14 days
  IS_PROD: process.env.NODE_ENV === "production",
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  DEBUG: true,
} as const;

// Enhanced logging utility
const log = {
  debug: (context: string, message: string, data?: any) => {
    if (CONFIG.DEBUG) {
      console.log(
        `[Auth:${context}] ${message}`,
        data ? JSON.stringify(data, null, 2) : "",
      );
    }
  },
  info: (context: string, message: string, data?: any) => {
    console.info(`[Auth:${context}] ${message}`, data || "");
  },
  warn: (context: string, message: string, data?: any) => {
    console.warn(`[Auth:${context}] ${message}`, data || "");
  },
  error: (context: string, message: string, error?: any) => {
    console.error(`[Auth:${context}] ${message}`, {
      error:
        error instanceof Error
          ? {
              name: error.name,
              message: error.message,
              stack: error.stack,
            }
          : error,
      timestamp: new Date().toISOString(),
    });
  },
};

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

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

class TokenCache {
  private cachedTokens: TokenData | null = null;
  private cacheTimestamp: number = 0;
  private readonly CACHE_TTL = 5000; // 5 seconds in milliseconds

  set(tokens: TokenData): void {
    this.cachedTokens = tokens;
    this.cacheTimestamp = Date.now();
    log.debug("TokenCache", "Tokens cached", {
      expiresAt: new Date(tokens.expires_at * 1000).toISOString(),
      cacheValidUntil: new Date(
        this.cacheTimestamp + this.CACHE_TTL,
      ).toISOString(),
    });
  }

  get(): TokenData | null {
    const now = Date.now();
    const cacheAge = now - this.cacheTimestamp;
    const isValid = this.cachedTokens && cacheAge < this.CACHE_TTL;

    log.debug("TokenCache", "Cache lookup", {
      hasCache: !!this.cachedTokens,
      cacheAge: `${cacheAge}ms`,
      ttl: `${this.CACHE_TTL}ms`,
      isValid,
    });

    return isValid ? this.cachedTokens : null;
  }

  clear(): void {
    log.debug("TokenCache", "Clearing cache");
    this.cachedTokens = null;
    this.cacheTimestamp = 0;
  }
}

class TokenRepository {
  private tokenCache: TokenCache;

  constructor(tokenCache: TokenCache) {
    this.tokenCache = tokenCache;
  }

  async get(): Promise<TokenData | null> {
    const startTime = Date.now();
    log.debug("TokenRepo", "Getting tokens from cookie");

    const cachedTokens = this.tokenCache.get();
    if (cachedTokens) {
      log.debug("TokenRepo", "Returning tokens from cache", {
        executionTime: `${Date.now() - startTime}ms`,
      });
      return cachedTokens;
    }

    try {
      const cookieStore = await cookies();
      const encrypted = cookieStore.get(CONFIG.COOKIE_NAME)?.value;

      if (!encrypted) {
        log.debug("TokenRepo", "No encrypted token found in cookie");
        return null;
      }

      log.debug("TokenRepo", "Encrypted token found, attempting to decrypt");
      const data = await decrypt(encrypted);

      if (
        typeof data !== "object" ||
        !data ||
        typeof data.access_token !== "string" ||
        typeof data.refresh_token !== "string" ||
        typeof data.expires_at !== "number"
      ) {
        log.warn("TokenRepo", "Invalid token structure detected", {
          hasData: !!data,
          dataType: typeof data,
          hasAccessToken: data && typeof data.access_token === "string",
          hasRefreshToken: data && typeof data.refresh_token === "string",
          hasExpiresAt: data && typeof data.expires_at === "number",
        });
        return null;
      }

      const tokenData = data as TokenData;
      const expiresIn = tokenData.expires_at - Math.floor(Date.now() / 1000);

      log.debug("TokenRepo", "Successfully retrieved and validated tokens", {
        expiresIn: `${expiresIn}s`,
        expiresAt: new Date(tokenData.expires_at * 1000).toISOString(),
        executionTime: `${Date.now() - startTime}ms`,
      });

      this.tokenCache.set(tokenData);

      return tokenData;
    } catch (error) {
      log.error("TokenRepo", "Failed to get tokens", error);
      return null;
    }
  }

  async set(tokens: TokenData): Promise<void> {
    const startTime = Date.now();
    const now = Math.floor(Date.now() / 1000);

    log.debug("TokenRepo", "Setting new tokens", {
      expiresAt: new Date(tokens.expires_at * 1000).toISOString(),
      expiresIn: `${tokens.expires_at - now}s`,
    });

    if (
      !tokens.access_token ||
      !tokens.refresh_token ||
      tokens.expires_at <= now
    ) {
      const errorDetails = {
        hasAccessToken: !!tokens.access_token,
        hasRefreshToken: !!tokens.refresh_token,
        expiresAt: tokens.expires_at,
        currentTime: now,
        isExpired: tokens.expires_at <= now,
      };
      log.error(
        "TokenRepo",
        "Cannot set token: Invalid or expired data provided",
        errorDetails,
      );
      throw new Error("Cannot set token: Invalid or expired data provided.");
    }

    try {
      const cookieStore = await cookies();
      const encrypted = await encrypt(tokens);

      cookieStore.set(CONFIG.COOKIE_NAME, encrypted, {
        httpOnly: true,
        secure: CONFIG.IS_PROD,
        sameSite: "lax",
        maxAge: CONFIG.MAX_AGE,
        path: "/",
      });

      this.tokenCache.set(tokens);

      log.info("TokenRepo", "Tokens successfully stored", {
        executionTime: `${Date.now() - startTime}ms`,
        cookieMaxAge: CONFIG.MAX_AGE,
        isProduction: CONFIG.IS_PROD,
      });
    } catch (error) {
      log.error("TokenRepo", "Failed to set tokens", error);
      throw error;
    }
  }

  async clear(): Promise<void> {
    log.info("TokenRepo", "Clearing authentication tokens");

    try {
      const cookieStore = await cookies();
      cookieStore.delete(CONFIG.COOKIE_NAME);

      this.tokenCache.clear();

      log.info("TokenRepo", "Tokens cleared successfully");
    } catch (error) {
      log.error("TokenRepo", "Failed to clear tokens", error);
    }
  }

  async isExpired(tokens: TokenData): Promise<boolean> {
    const buffer = 30;
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = tokens.expires_at - buffer;
    const isExpired = now >= expiresAt;

    log.debug("TokenRepo", "Checking token expiration", {
      currentTime: now,
      expiresAt: tokens.expires_at,
      bufferSeconds: buffer,
      effectiveExpiry: expiresAt,
      timeUntilExpiry: `${expiresAt - now}s`,
      isExpired,
    });

    return isExpired;
  }
}

class TokenRefreshService {
  private tokenRepo: TokenRepository;
  private refreshPromise: Promise<TokenData> | null = null;

  constructor(tokenRepo: TokenRepository) {
    this.tokenRepo = tokenRepo;
  }

  async refresh(currentRefreshToken: string): Promise<TokenData> {
    if (this.refreshPromise) {
      log.debug(
        "RefreshService",
        "Refresh already in progress, returning existing promise",
      );
      return this.refreshPromise;
    }

    const refreshId = Math.random().toString(36).substring(7);
    log.info("RefreshService", "Starting token refresh", { refreshId });

    this.refreshPromise = (async () => {
      const startTime = Date.now();

      try {
        log.debug("RefreshService", "Calling refresh token API", { refreshId });
        const client = new Client(CONFIG.BASE_URL, {});
        const response = await client.authentication.RefreshToken({
          refresh_token: currentRefreshToken,
        });

        const newTokens: TokenData = {
          access_token: response.access_token,
          refresh_token: response.refresh_token,
          expires_at: response.expires_at,
        };

        const expiresIn = newTokens.expires_at - Math.floor(Date.now() / 1000);
        log.info("RefreshService", "Token refresh successful", {
          refreshId,
          executionTime: `${Date.now() - startTime}ms`,
          newExpiresIn: `${expiresIn}s`,
          newExpiresAt: new Date(newTokens.expires_at * 1000).toISOString(),
        });

        return newTokens;
      } catch (error) {
        log.error("RefreshService", "Token refresh failed", {
          refreshId,
          executionTime: `${Date.now() - startTime}ms`,
          error,
        });

        await this.tokenRepo.clear();
        log.info("RefreshService", "Tokens cleared due to refresh failure", {
          refreshId,
        });

        throw new TokenRefreshError("Unable to refresh session");
      } finally {
        this.refreshPromise = null;
        log.debug("RefreshService", "Refresh promise cleared", { refreshId });
      }
    })();

    return this.refreshPromise;
  }
}

const tokenCache = new TokenCache();
const tokenRepository = new TokenRepository(tokenCache);
const tokenRefreshService = new TokenRefreshService(tokenRepository);

export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  "use server";
  log.info("API", "storeAuthTokens called", {
    expiresAt: new Date(expiresAt * 1000).toISOString(),
  });

  await tokenRepository.set({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

export async function clearAuthTokens(): Promise<void> {
  "use server";
  log.info("API", "clearAuthTokens called");
  await tokenRepository.clear();
}

export async function isAuthenticated(): Promise<boolean> {
  "use server";
  const startTime = Date.now();
  log.debug("API", "isAuthenticated check started");

  const tokens = await tokenRepository.get();
  if (!tokens) {
    log.debug("API", "isAuthenticated: No tokens found", {
      executionTime: `${Date.now() - startTime}ms`,
    });
    return false;
  }

  const isExpired = await tokenRepository.isExpired(tokens);
  if (isExpired) {
    log.info("API", "Tokens expired, attempting refresh");

    try {
      const newTokens = await tokenRefreshService.refresh(tokens.refresh_token);
      await tokenRepository.set(newTokens);

      log.info("API", "isAuthenticated: Tokens refreshed successfully", {
        executionTime: `${Date.now() - startTime}ms`,
      });
      return true;
    } catch (error) {
      log.error("API", "isAuthenticated: Token refresh failed", {
        error,
        executionTime: `${Date.now() - startTime}ms`,
      });
      return false;
    }
  }

  log.debug("API", "isAuthenticated: Valid tokens found", {
    executionTime: `${Date.now() - startTime}ms`,
  });
  return true;
}

export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  log.debug("API", "getAuthTokens called");
  return tokenRepository.get();
}

async function getValidToken(): Promise<string> {
  "use server";
  const startTime = Date.now();
  log.debug("API", "getValidToken called");

  const tokens = await tokenRepository.get();
  if (!tokens) {
    log.warn("API", "getValidToken: No tokens available");
    throw new AuthenticationError("Unauthorized");
  }

  // Check if tokens are expired and refresh if needed
  const isExpired = await tokenRepository.isExpired(tokens);
  if (isExpired) {
    log.info("API", "getValidToken: Tokens expired, attempting refresh");

    try {
      const newTokens = await tokenRefreshService.refresh(tokens.refresh_token);
      await tokenRepository.set(newTokens);

      log.info("API", "getValidToken: Tokens refreshed successfully", {
        executionTime: `${Date.now() - startTime}ms`,
      });

      return newTokens.access_token;
    } catch (error) {
      log.error("API", "getValidToken: Token refresh failed", {
        error,
        executionTime: `${Date.now() - startTime}ms`,
      });
      throw new AuthenticationError("Unauthorized");
    }
  }

  log.debug("API", "getValidToken: Returning valid access token", {
    executionTime: `${Date.now() - startTime}ms`,
  });
  return tokens.access_token;
}

export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  log.debug("API", "createServerApi called", { mode });

  if (mode === "public") {
    log.debug("API", "Creating public API client");
    return new Client(CONFIG.BASE_URL, {});
  }

  try {
    const token = await getValidToken();
    log.debug("API", "Creating authenticated API client");
    return new Client(CONFIG.BASE_URL, { auth: token });
  } catch (error) {
    log.error("API", "Failed to create authenticated API client", error);
    throw new AuthenticationError("Unauthorized");
  }
}
