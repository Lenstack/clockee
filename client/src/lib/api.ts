// lib/api.ts
import Client from "@/generated/client";
import { cookies } from "next/headers";
import { encrypt, decrypt } from "@/lib/encryption";

// --- Configuration ---
const TOKEN_COOKIE_NAME = "ckt";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const REFRESH_BUFFER = 5 * 60; // 5 minutes (Refresh if token expires in < 5 mins)

// --- Types ---
export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

// --- Helpers ---

function getBaseUrl(): string {
  if (typeof window === "undefined") {
    // Server-side: use environment variable or localhost
    return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  }
  // Client-side: use environment variable
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}

/**
 * Service to handle token storage and retrieval using HttpOnly cookies.
 * State is not stored in memory; everything comes from the request context.
 */
class TokenRepository {
  /**
   * Retrieves and decrypts tokens from cookies.
   */
  static async getTokens(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encryptedToken = cookieStore.get(TOKEN_COOKIE_NAME)?.value;

      if (!encryptedToken) return null;

      const tokenData: TokenData = await decrypt(encryptedToken);

      // Basic structure validation
      if (
        !tokenData.access_token ||
        !tokenData.refresh_token ||
        !tokenData.expires_at
      ) {
        return null;
      }

      return tokenData;
    } catch (error) {
      console.error("Failed to retrieve/decrypt tokens:", error);
      return null;
    }
  }

  /**
   * Encrypts and saves tokens to cookies.
   */
  static async setTokens(tokens: TokenData): Promise<void> {
    const cookieStore = await cookies();
    const encryptedValue = await encrypt(tokens);

    cookieStore.set(TOKEN_COOKIE_NAME, encryptedValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: MAX_AGE,
      path: "/",
    });
  }

  /**
   * Clears the auth cookie.
   */
  static async clearTokens(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(TOKEN_COOKIE_NAME);
  }

  /**
   * Checks if the token is expired or nearing expiry.
   */
  static needsRefresh(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at - now < REFRESH_BUFFER;
  }
}

/**
 * Logic to refresh tokens using the Encore API.
 */
async function performTokenRefresh(refreshToken: string): Promise<TokenData> {
  // Create a PUBLIC client for the refresh call to avoid recursion
  // (We don't want the refresh call itself to trigger another refresh)
  const publicClient = new Client(getBaseUrl(), {});

  const response = await publicClient.authentication.RefreshToken({
    refresh_token: refreshToken,
  });

  return {
    access_token: response.access_token,
    refresh_token: response.refresh_token,
    expires_at: response.expires_at,
  };
}

/**
 * Core logic: Get valid token, refresh if necessary.
 * Used by both Server Components and Server Actions.
 */
async function getValidAuthLogic(): Promise<string | null> {
  const tokens = await TokenRepository.getTokens();

  if (!tokens) {
    return null;
  }

  // If token is still valid for a while, return it
  if (!TokenRepository.needsRefresh(tokens)) {
    return tokens.access_token;
  }

  // Token is expired or expiring soon -> Refresh
  try {
    const newTokens = await performTokenRefresh(tokens.refresh_token);
    await TokenRepository.setTokens(newTokens);
    return newTokens.access_token;
  } catch (error) {
    console.error("Token refresh failed:", error);
    // If refresh fails, clear tokens to force login
    await TokenRepository.clearTokens();
    return null;
  }
}

// --- Server Actions (For Client Components) ---

/**
 * Server Action to retrieve a valid access token.
 * Client components call this to get a token without exposing the refresh logic.
 */
export async function getValidAccessToken(): Promise<string | null> {
  "use server";
  return getValidAuthLogic();
}

// --- Server-Side Client Factory ---

/**
 * Creates an API client for Server Components.
 * The 'auth' hook runs on the server for every request.
 */
export async function createServerApi(): Promise<Client> {
  return new Client(getBaseUrl(), {
    auth: async () => {
      const token = await getValidAuthLogic();
      if (!token) {
        throw new Error("Unauthorized: No valid token found");
      }
      return token;
    },
  });
}

// --- Client-Side Client Factory ---

/**
 * Creates an API client for Client Components.
 * The 'auth' hook calls a Server Action to retrieve/refresh tokens securely.
 */
export function createClientApi(): Client {
  return new Client(getBaseUrl(), {
    auth: async () => {
      const token = await getValidAccessToken();
      if (!token) {
        throw new Error("Unauthorized: Please sign in");
      }
      return token;
    },
  });
}

// --- Auth Utilities (Server Actions) ---

/**
 * Stores tokens after login.
 */
export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  "use server";
  await TokenRepository.setTokens({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

/**
 * Clears tokens after logout.
 */
export async function clearAuthTokens(): Promise<void> {
  "use server";
  await TokenRepository.clearTokens();
}

/**
 * Checks if the user is currently authenticated.
 */
export async function isAuthenticated(): Promise<boolean> {
  "use server";
  const token = await getValidAuthLogic();
  return !!token;
}

/**
 * Retrieves the raw token data (if needed).
 */
export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return TokenRepository.getTokens();
}
