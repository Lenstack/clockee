// lib/api-client.ts
import Client from "@/generated/client"; // Your generated client
import { cookies } from "next/headers";
import { encrypt, decrypt } from "@/lib/encryption";

const TOKEN_COOKIE_NAME = "ckt";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

/**
 * Server-side API client creator with automatic token refresh
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  // Get encrypted tokens from cookies
  const cookieStore = await cookies();
  const encryptedTokens = cookieStore.get(TOKEN_COOKIE_NAME)?.value;

  if (!encryptedTokens) {
    throw new Error("No authentication tokens found");
  }

  const tokens: TokenData = await decrypt(encryptedTokens);

  // Check if token needs refresh
  const now = Math.floor(Date.now() / 1000);
  const timeUntilExpiry = tokens.expires_at - now;
  const shouldRefresh = timeUntilExpiry < 5 * 60;

  if (shouldRefresh) {
    const newTokens = await refreshTokens(tokens.refresh_token, baseUrl);
    await setTokens(newTokens);
    return new Client(baseUrl, { auth: newTokens.access_token });
  }

  return new Client(baseUrl, {
    auth: async () => {
      // Double-check token validity on each request
      const currentTokens = await getTokens();
      if (!currentTokens) {
        throw new Error("Authentication required");
      }

      const now = Math.floor(Date.now() / 1000);
      if (currentTokens.expires_at <= now) {
        const refreshed = await refreshTokens(
          currentTokens.refresh_token,
          baseUrl,
        );
        await setTokens(refreshed);
        return refreshed.access_token;
      }

      return currentTokens.access_token;
    },
  });
}

/**
 * Client-side API client creator with automatic token refresh
 */
export function createClientApi(mode: "public" | "private" = "public"): Client {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  return new Client(baseUrl, {
    auth: async () => {
      // Call server action to get valid token
      const token = await getValidAccessToken();
      if (!token) {
        throw new Error("Authentication required");
      }
      return token;
    },
  });
}

/**
 * Refresh tokens using the refresh token
 */
async function refreshTokens(
  refreshToken: string,
  baseUrl: string,
): Promise<TokenData> {
  const client = new Client(baseUrl, {});

  const response = await client.authentication.RefreshToken({
    refresh_token: refreshToken,
  });

  return {
    access_token: response.access_token,
    refresh_token: response.refresh_token,
    expires_at: response.expires_at,
  };
}

/**
 * Get tokens from encrypted cookies
 */
async function getTokens(): Promise<TokenData | null> {
  const cookieStore = await cookies();
  const encryptedTokens = cookieStore.get(TOKEN_COOKIE_NAME)?.value;

  if (!encryptedTokens) {
    return null;
  }

  return await decrypt(encryptedTokens);
}

/**
 * Set tokens in encrypted cookies
 */
async function setTokens(tokens: TokenData): Promise<void> {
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

/**
 * Server action to get valid access token (for client components)
 */
export async function getValidAccessToken(): Promise<string | null> {
  "use server";

  const tokens = await getTokens();
  if (!tokens) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);

  // If token is expired or about to expire, refresh it
  if (tokens.expires_at - now < 5 * 60) {
    try {
      const baseUrl = getBaseUrl();
      const refreshed = await refreshTokens(tokens.refresh_token, baseUrl);
      await setTokens(refreshed);
      return refreshed.access_token;
    } catch (error) {
      console.error("Token refresh failed:", error);
      return null;
    }
  }

  return tokens.access_token;
}

/**
 * Store tokens after successful authentication
 */
export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  "use server";

  await setTokens({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

/**
 * Clear authentication tokens
 */
export async function clearAuthTokens(): Promise<void> {
  "use server";

  const cookieStore = await cookies();
  cookieStore.delete(TOKEN_COOKIE_NAME);
}

/**
 * Get current authentication tokens (decrypted)
 */
export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";

  return await getTokens();
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  "use server";

  const tokens = await getTokens();

  if (!tokens) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);

  // Check if access token is still valid or can be refreshed
  if (tokens.expires_at > now) {
    return true;
  }

  // Try to refresh the token
  try {
    const baseUrl = getBaseUrl();
    const refreshed = await refreshTokens(tokens.refresh_token, baseUrl);
    await setTokens(refreshed);
    return true;
  } catch (error) {
    // Refresh failed, user needs to re-authenticate
    await clearAuthTokens();
    return false;
  }
}

/**
 * Get base URL for API
 */
function getBaseUrl(): string {
  // Adjust this based on your environment
  if (typeof window === "undefined") {
    // Server-side
    return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  }
  // Client-side
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}
