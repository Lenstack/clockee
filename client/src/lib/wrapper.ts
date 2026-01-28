import { cookies } from "next/headers";
import { decrypt, encrypt } from "@/lib/encryption";
import Client from "@/generated/client";

const CONFIG = {
  COOKIE_NAME: "ckt",
  MAX_AGE: 1209600, // 14 days
  IS_PROD: process.env.NODE_ENV === "production",
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
} as const;

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface RefreshState {
  id: string;
  in_progress: boolean;
  started_at: number;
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

class TokenRepository {
  async get(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encrypted = cookieStore.get(CONFIG.COOKIE_NAME)?.value;
      if (!encrypted) return null;

      const data = await decrypt(encrypted);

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

  async isExpired(tokens: TokenData): Promise<boolean> {
    const buffer = 30;
    return Math.floor(Date.now() / 1000) >= tokens.expires_at - buffer;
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
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const client = new Client(CONFIG.BASE_URL, {});
        const response = await client.authentication.RefreshToken({
          refresh_token: currentRefreshToken,
        });

        const newTokens: TokenData = {
          access_token: response.access_token,
          refresh_token: response.refresh_token,
          expires_at: response.expires_at,
        };

        return newTokens;
      } catch (error) {
        console.error("[RefreshService] API Error:", error);
        await this.tokenRepo.clear();
        throw new TokenRefreshError("Unable to refresh session");
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }
}

const tokenRepository = new TokenRepository();
const tokenRefreshService = new TokenRefreshService(tokenRepository);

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

export async function clearAuthTokens(): Promise<void> {
  "use server";
  await tokenRepository.clear();
}

export async function isAuthenticated(): Promise<boolean> {
  "use server";
  const tokens = await tokenRepository.get();
  if (!tokens) {
    return false;
  }

  const isExpired = await tokenRepository.isExpired(tokens);
  if (isExpired) {
    try {
      const newTokens = await tokenRefreshService.refresh(tokens.refresh_token);
      await tokenRepository.set(newTokens);
      return true;
    } catch (error) {
      console.error("Failed to refresh tokens:", error);
      return false;
    }
  }

  return true;
}

export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return tokenRepository.get();
}

async function getValidToken(): Promise<string> {
  "use server";
  const tokens = await tokenRepository.get();
  if (!tokens) {
    throw new AuthenticationError("Unauthorized");
  }
  return tokens.access_token;
}

export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  try {
    const token = await getValidToken();
    return new Client(CONFIG.BASE_URL, { auth: token });
  } catch (error) {
    throw new AuthenticationError("Unauthorized");
  }
}
