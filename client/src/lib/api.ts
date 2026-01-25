import Client, { Environment, Local } from "@/generated/client";
import { cookies } from "next/headers";

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface CookieConfig {
  name: string;
  maxAge: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "strict" | "none";
  path: string;
}

interface RefreshResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const COOKIE_CONFIGS = {
  access_token: {
    name: "cka",
    maxAge: 600, // 10 minutes
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  },
  refresh_token: {
    name: "ckr",
    maxAge: 1209600, // 14 days
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  },
  expires_at: {
    name: "ckx",
    maxAge: 600, // 10 minutes
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  },
} as const satisfies Record<string, CookieConfig>;

const TOKEN_REFRESH_BUFFER = 60; // Refresh 60 seconds before expiry

// ============================================================================
// SINGLETON PATTERN - Token Manager
// ============================================================================

class TokenManager {
  private static instance: TokenManager;

  private constructor() {}

  public static getInstance(): TokenManager {
    if (!TokenManager.instance) {
      TokenManager.instance = new TokenManager();
    }
    return TokenManager.instance;
  }

  async getTokens(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();

      const accessToken = cookieStore.get(
        COOKIE_CONFIGS.access_token.name,
      )?.value;
      const refreshToken = cookieStore.get(
        COOKIE_CONFIGS.refresh_token.name,
      )?.value;
      const expiresAtStr = cookieStore.get(
        COOKIE_CONFIGS.expires_at.name,
      )?.value;

      if (!accessToken || !refreshToken || !expiresAtStr) {
        return null;
      }

      const expiresAt = parseInt(expiresAtStr, 10);
      if (isNaN(expiresAt)) {
        return null;
      }

      return {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_at: expiresAt,
      };
    } catch (error) {
      console.error("Error retrieving tokens:", error);
      return null;
    }
  }

  async setTokens(tokenData: TokenData): Promise<void> {
    try {
      const cookieStore = await cookies();

      await Promise.all([
        cookieStore.set(
          COOKIE_CONFIGS.access_token.name,
          tokenData.access_token,
          COOKIE_CONFIGS.access_token,
        ),
        cookieStore.set(
          COOKIE_CONFIGS.refresh_token.name,
          tokenData.refresh_token,
          COOKIE_CONFIGS.refresh_token,
        ),
        cookieStore.set(
          COOKIE_CONFIGS.expires_at.name,
          tokenData.expires_at.toString(),
          COOKIE_CONFIGS.expires_at,
        ),
      ]);
    } catch (error) {
      console.error("Error setting tokens:", error);
      throw new Error("Failed to set authentication tokens");
    }
  }

  async clearTokens(): Promise<void> {
    try {
      const cookieStore = await cookies();

      await Promise.all([
        cookieStore.delete(COOKIE_CONFIGS.access_token.name),
        cookieStore.delete(COOKIE_CONFIGS.refresh_token.name),
        cookieStore.delete(COOKIE_CONFIGS.expires_at.name),
      ]);
    } catch (error) {
      console.error("Error clearing tokens:", error);
      throw new Error("Failed to clear authentication tokens");
    }
  }

  isTokenExpired(expiresAt: number): boolean {
    const now = Math.floor(Date.now() / 1000);
    return now >= expiresAt - TOKEN_REFRESH_BUFFER;
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      const tokens = await this.getTokens();

      if (!tokens) {
        return false;
      }

      // Check if refresh token is still valid (not expired)
      const now = Math.floor(Date.now() / 1000);
      const refreshTokenMaxAge = COOKIE_CONFIGS.refresh_token.maxAge;
      const refreshTokenExpiresAt =
        tokens.expires_at +
        refreshTokenMaxAge -
        COOKIE_CONFIGS.access_token.maxAge;

      // User is authenticated if refresh token hasn't expired
      // (access token can be expired, as it will be refreshed automatically)
      return now < refreshTokenExpiresAt;
    } catch (error) {
      console.error("Error checking authentication status:", error);
      return false;
    }
  }
}

// ============================================================================
// STRATEGY PATTERN - Token Refresh Strategy
// ============================================================================

interface TokenRefreshStrategy {
  refresh(refreshToken: string, baseUrl: string): Promise<RefreshResponse>;
}

class DefaultTokenRefreshStrategy implements TokenRefreshStrategy {
  async refresh(
    refreshToken: string,
    baseUrl: string,
  ): Promise<RefreshResponse> {
    const response = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!response.ok) {
      throw new Error(`Token refresh failed: ${response.status}`);
    }

    return response.json();
  }
}

// ============================================================================
// FACTORY PATTERN - Client Factory
// ============================================================================

class ClientFactory {
  private static tokenManager = TokenManager.getInstance();
  private static refreshStrategy: TokenRefreshStrategy =
    new DefaultTokenRefreshStrategy();

  private static getBaseUrl(): string {
    return process.env.NODE_ENV === "development"
      ? Local
      : Environment("staging");
  }

  static async createPublicClient(): Promise<Client> {
    const baseUrl = this.getBaseUrl();
    return new Client(baseUrl, {});
  }

  static async createPrivateClient(): Promise<Client> {
    const baseUrl = this.getBaseUrl();
    const tokenData = await this.tokenManager.getTokens();

    if (!tokenData) {
      throw new Error("Authentication required: No tokens found");
    }

    // Check if token needs refresh
    if (this.tokenManager.isTokenExpired(tokenData.expires_at)) {
      await this.refreshTokens(tokenData.refresh_token, baseUrl);
      // Get updated tokens after refresh
      const updatedTokenData = await this.tokenManager.getTokens();
      if (!updatedTokenData) {
        throw new Error("Failed to retrieve tokens after refresh");
      }
      tokenData.access_token = updatedTokenData.access_token;
    }

    return new Client(baseUrl, {
      auth: tokenData.access_token,
    });
  }

  private static async refreshTokens(
    refreshToken: string,
    baseUrl: string,
  ): Promise<void> {
    try {
      const response = await this.refreshStrategy.refresh(
        refreshToken,
        baseUrl,
      );

      const now = Math.floor(Date.now() / 1000);
      const expiresAt = now + response.expires_in;

      await this.tokenManager.setTokens({
        access_token: response.access_token,
        refresh_token: response.refresh_token || refreshToken,
        expires_at: expiresAt,
      });
    } catch (error) {
      // Clear tokens on refresh failure
      await this.tokenManager.clearTokens();
      throw new Error("Token refresh failed - please login again");
    }
  }

  static setRefreshStrategy(strategy: TokenRefreshStrategy): void {
    this.refreshStrategy = strategy;
  }
}

// ============================================================================
// PUBLIC API
// ============================================================================

export const getTokens = async (): Promise<TokenData> => {
  const tokenManager = TokenManager.getInstance();
  const tokens = await tokenManager.getTokens();

  if (!tokens) {
    throw new Error("No tokens found");
  }

  return tokens;
};

export const setTokens = async (
  access_token: string,
  refresh_token: string,
  expires_at: number,
): Promise<void> => {
  const tokenManager = TokenManager.getInstance();
  await tokenManager.setTokens({
    access_token,
    refresh_token,
    expires_at,
  });
};

export const clearTokens = async (): Promise<void> => {
  const tokenManager = TokenManager.getInstance();
  await tokenManager.clearTokens();
};

export const createApi = async (
  mode: "public" | "private" = "public",
): Promise<Client> => {
  if (mode === "public") {
    return ClientFactory.createPublicClient();
  }
  return ClientFactory.createPrivateClient();
};

export const isAuthenticated = async (): Promise<boolean> => {
  const tokenManager = TokenManager.getInstance();
  return tokenManager.isAuthenticated();
};

// Export factory for advanced use cases
export { ClientFactory, TokenManager };

// Export types
export type { TokenData, RefreshResponse, TokenRefreshStrategy };
