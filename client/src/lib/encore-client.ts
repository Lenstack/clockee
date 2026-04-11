/**
 * Encore Client Wrapper with Automatic Token Refresh
 *
 * Creates configured Encore API clients with proper authentication handling.
 * Automatically refreshes access tokens when they expire.
 */

import Client, {
  Local,
  Environment,
  type ClientOptions,
  type dto,
} from "@/generated/client";
import { authStore, $auth } from "@/stores/auth.store";

/**
 * API client mode
 * - public: No authentication required (sign-in, sign-up, etc.)
 * - private: Requires authentication token (user-specific operations)
 */
export type ApiMode = "public" | "private";

/**
 * Token expiry threshold in milliseconds
 * Tokens are refreshed when less than this time remains
 */
const TOKEN_REFRESH_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Creates an Encore API client with the specified mode
 *
 * @param mode - 'public' for unauthenticated calls, 'private' for authenticated calls
 * @returns Configured Encore Client instance
 *
 * @example
 * // Public API (no auth required)
 * const publicApi = await createServerApi('public');
 * await publicApi.authentication.SignIn({ email, password });
 *
 * @example
 * // Private API (requires auth token from store)
 * const privateApi = await createServerApi('private');
 * await privateApi.authentication.Me();
 */
export async function createServerApi(
  mode: ApiMode = "public",
): Promise<Client> {
  const baseUrl = getBaseUrl();

  if (mode === "private") {
    const authToken = getAuthToken();

    if (!authToken) {
      console.warn("No auth token found, creating public API client");
      return new Client(baseUrl, {});
    }

    // Check if token needs refresh before creating client
    const refreshedToken = await refreshExpiringToken(authToken);

    const options: ClientOptions = {
      auth: refreshedToken || authToken,
    };

    return new Client(baseUrl, options);
  }

  // Public client — no auth
  return new Client(baseUrl, {});
}

/**
 * Get auth token from store
 */
function getAuthToken(): string | null {
  const state = $auth.get();
  if (state?.accessToken) {
    return state.accessToken;
  }
  return null;
}

/**
 * Get base URL based on environment
 */
function getBaseUrl(): string {
  const mode =
    import.meta.env.MODE || import.meta.env.VITE_MODE || "development";

  const explicitUrl = import.meta.env.VITE_ENCORE_BASE_URL;
  if (explicitUrl) {
    return explicitUrl;
  }

  switch (mode) {
    case "production":
      return Environment("clockee-3m52");

    case "preview": {
      const prNumber = import.meta.env.VITE_PR_NUMBER;
      return prNumber
        ? Environment(`pr${prNumber}`)
        : Environment("clockee-3m52");
    }

    case "staging":
      return Environment("staging");

    case "development":
    default:
      return Local; // http://localhost:4000
  }
}

/**
 * Check if token is expiring soon and refresh if needed
 *
 * @param currentToken - Current access token
 * @returns New token if refreshed, null otherwise
 */
async function refreshExpiringToken(
  currentToken: string,
): Promise<string | null> {
  const authState = $auth.get();

  if (!authState?.expiresAt) {
    // No expiry time, can't determine if refresh needed
    return null;
  }

  const now = Date.now();
  const expiresAt = authState.expiresAt;
  const timeUntilExpiry = expiresAt - now;

  // Check if token is expiring soon
  if (timeUntilExpiry > TOKEN_REFRESH_THRESHOLD_MS) {
    // Token still valid, no refresh needed
    return null;
  }

  // Token is expiring or expired, attempt refresh
  console.log("[encore-client] Token expiring soon, refreshing...");

  try {
    const refreshToken = authState.refreshToken;
    if (!refreshToken) {
      console.warn("[encore-client] No refresh token available");
      return null;
    }

    // Create a temporary client for token refresh (using current token)
    const tempClient = new Client(getBaseUrl(), { auth: currentToken });

    // Call refresh endpoint
    const response = await tempClient.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    if (response.code === 0 || response.code === 200) {
      // Update auth store with new tokens
      const newAuthState = {
        accessToken: response.access_token,
        refreshToken: response.refresh_token || refreshToken,
        expiresAt: response.expires_at,
        user: authState.user,
      };

      authStore.setState(newAuthState);
      console.log("[encore-client] Token refreshed successfully");

      return response.access_token;
    }

    console.warn(
      "[encore-client] Refresh returned non-success code:",
      response.code,
    );
    return null;
  } catch (error) {
    console.error("[encore-client] Token refresh failed:", error);

    // If refresh fails with 401, clear auth state
    if (error instanceof Error && error.message.includes("401")) {
      handleUnauthorized();
    }

    return null;
  }
}

/**
 * Handle unauthorized access (401)
 * Clears all auth state and notifies listeners via a custom DOM event.
 */
function handleUnauthorized(): void {
  console.warn(
    "[encore-client] API request unauthorized (401) - clearing auth state",
  );

  // authStore.logout() clears $auth, $user, and the authToken atom
  authStore.logout();

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("auth:unauthorized"));
  }
}

/**
 * Get public API client (no authentication)
 *
 * Use for: sign-in, sign-up, forgot password, magic link, etc.
 */
export async function getPublicApi(): Promise<Client> {
  return createServerApi("public");
}

/**
 * Get private API client (with authentication)
 *
 * Use for: user-specific operations, organization management, etc.
 * Will fall back to public mode if no auth token is available.
 */
export async function getPrivateApi(): Promise<Client> {
  return createServerApi("private");
}

/**
 * Get API client, automatically choosing public or private based on auth state
 *
 * @example
 * const api = await getApi();
 * const user = await api.authentication.Me(); // Will work if authenticated
 */
export async function getApi(): Promise<Client> {
  const hasAuth = getAuthToken() !== null;
  return createServerApi(hasAuth ? "private" : "public");
}

/**
 * Validate auth token by making a test API call
 *
 * @returns true if token is valid, false otherwise
 */
export async function validateAuthToken(): Promise<boolean> {
  try {
    const client = await getPrivateApi();
    await client.authentication.Me();
    return true;
  } catch (error) {
    console.error("Auth token validation failed:", error);
    return false;
  }
}

/**
 * Manually refresh auth token
 *
 * @returns New token if refreshed, null otherwise
 */
export async function refreshToken(): Promise<string | null> {
  const currentToken = getAuthToken();
  if (!currentToken) {
    console.warn("[encore-client] No current token to refresh");
    return null;
  }

  return refreshExpiringToken(currentToken);
}

export default createServerApi;
