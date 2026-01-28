import Client from "@/generated/client";
import { cookies } from "next/headers";
import { encrypt, decrypt } from "@/lib/encryption";

// =============================================================================
// CONFIGURATION
// =============================================================================

const CONFIG = {
  COOKIE_NAME: "ckt",
  REFRESH_STATE_COOKIE: "ckt_refresh_state",
  MAX_AGE: 60 * 60 * 24 * 7, // 7 days
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  IS_PROD: process.env.NODE_ENV === "production",

  // Refresh strategy
  REFRESH_BUFFER_SECONDS: 60, // Refresh 60s before expiry
  REFRESH_TIMEOUT_MS: 10000, // 10s max for refresh operation
  MAX_REFRESH_WAIT_MS: 5000, // Wait max 5s for in-progress refresh
  REFRESH_STATE_TTL_MS: 15000, // Refresh state expires after 15s
} as const;

// =============================================================================
// TYPES
// =============================================================================

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface RefreshState {
  in_progress: boolean;
  started_at: number;
  fingerprint: string;
  attempt_id: string;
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

// =============================================================================
// IN-MEMORY REQUEST COALESCING CACHE
// =============================================================================
// This prevents multiple simultaneous refresh attempts within the same
// serverless function invocation (warm container)
// =============================================================================

interface CoalescedRequest {
  promise: Promise<TokenData>;
  timestamp: number;
}

class RefreshCoalescer {
  private cache = new Map<string, CoalescedRequest>();
  private readonly TTL = 15000; // 15 seconds

  get(key: string): Promise<TokenData> | null {
    const cached = this.cache.get(key);
    if (!cached) return null;

    // Check if expired
    if (Date.now() - cached.timestamp > this.TTL) {
      this.cache.delete(key);
      return null;
    }

    return cached.promise;
  }

  set(key: string, promise: Promise<TokenData>): void {
    this.cache.set(key, {
      promise,
      timestamp: Date.now(),
    });

    // Auto-cleanup after TTL
    setTimeout(() => this.cache.delete(key), this.TTL);
  }

  clear(key: string): void {
    this.cache.delete(key);
  }

  // Periodic cleanup of stale entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > this.TTL) {
        this.cache.delete(key);
      }
    }
  }
}

// Singleton instance (survives across requests in warm containers)
const refreshCoalescer = new RefreshCoalescer();

// Cleanup every 30 seconds
if (typeof setInterval !== "undefined") {
  setInterval(() => refreshCoalescer.cleanup(), 30000);
}

// =============================================================================
// COOKIE OPERATIONS (Server Actions)
// =============================================================================

/**
 * Get tokens from encrypted cookie
 */
async function getTokensFromCookie(): Promise<TokenData | null> {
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
      console.warn("[Auth] Invalid token structure");
      return null;
    }

    return data as TokenData;
  } catch (error) {
    console.error("[Auth] Get tokens error:", error);
    return null;
  }
}

/**
 * Store tokens in encrypted cookie
 */
async function setTokensInCookie(tokens: TokenData): Promise<void> {
  const now = Math.floor(Date.now() / 1000);

  if (
    !tokens.access_token ||
    !tokens.refresh_token ||
    tokens.expires_at <= now
  ) {
    throw new Error("Invalid or expired token data");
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

/**
 * Get refresh state from cookie
 */
async function getRefreshState(): Promise<RefreshState | null> {
  try {
    const cookieStore = await cookies();
    const stateJson = cookieStore.get(CONFIG.REFRESH_STATE_COOKIE)?.value;

    if (!stateJson) return null;

    const state = JSON.parse(stateJson) as RefreshState;

    // Check if state is expired
    if (Date.now() - state.started_at > CONFIG.REFRESH_STATE_TTL_MS) {
      await clearRefreshState();
      return null;
    }

    return state;
  } catch {
    return null;
  }
}

/**
 * Set refresh state in cookie
 */
async function setRefreshState(state: RefreshState): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(CONFIG.REFRESH_STATE_COOKIE, JSON.stringify(state), {
    httpOnly: true,
    secure: CONFIG.IS_PROD,
    sameSite: "lax",
    maxAge: CONFIG.REFRESH_STATE_TTL_MS / 1000,
    path: "/",
  });
}

/**
 * Clear refresh state cookie
 */
async function clearRefreshState(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(CONFIG.REFRESH_STATE_COOKIE);
  } catch {
    // Ignore errors
  }
}

/**
 * Clear all auth cookies
 */
async function clearAllCookies(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(CONFIG.COOKIE_NAME);
    cookieStore.delete(CONFIG.REFRESH_STATE_COOKIE);
  } catch (error) {
    console.error("[Auth] Clear cookies error:", error);
  }
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Check if token needs refresh (proactive refresh)
 */
function needsRefresh(tokens: TokenData): boolean {
  const now = Math.floor(Date.now() / 1000);
  return now >= tokens.expires_at - CONFIG.REFRESH_BUFFER_SECONDS;
}

/**
 * Check if token is completely expired
 */
function isExpired(tokens: TokenData): boolean {
  const now = Math.floor(Date.now() / 1000);
  return now >= tokens.expires_at;
}

/**
 * Generate fingerprint for token
 */
function generateFingerprint(token: string): string {
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    const char = token.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Generate unique attempt ID
 */
function generateAttemptId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Wait with timeout
 */
async function waitWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage: string,
): Promise<T> {
  let timeoutId: NodeJS.Timeout;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(errorMessage));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId!);
    return result;
  } catch (error) {
    clearTimeout(timeoutId!);
    throw error;
  }
}

// =============================================================================
// CORE REFRESH LOGIC
// =============================================================================

/**
 * Perform actual token refresh via API
 */
async function performRefresh(refreshToken: string): Promise<TokenData> {
  const client = new Client(CONFIG.BASE_URL, {});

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
 * Wait for in-progress refresh to complete
 */
async function waitForRefreshCompletion(
  currentFingerprint: string,
  maxWaitMs: number,
): Promise<TokenData | null> {
  const startTime = Date.now();
  const pollInterval = 100;

  while (Date.now() - startTime < maxWaitMs) {
    // Check if refresh state has changed
    const state = await getRefreshState();

    if (!state || !state.in_progress) {
      // Refresh completed, get new tokens
      const tokens = await getTokensFromCookie();

      if (tokens && !needsRefresh(tokens)) {
        return tokens;
      }

      return null;
    }

    // Wait before checking again
    await new Promise((resolve) => setTimeout(resolve, pollInterval));
  }

  return null;
}

/**
 * CORE: Refresh tokens with request coalescing
 *
 * This is the heart of the solution. It ensures only ONE refresh
 * operation happens at a time, even across multiple concurrent requests.
 *
 * Flow:
 * 1. Check in-memory cache first (fast path for warm containers)
 * 2. Check cookie-based refresh state (cross-request coordination)
 * 3. If refresh in progress by another request, wait for it
 * 4. If no refresh in progress, acquire lock and perform refresh
 * 5. Double-check after acquiring lock (another request might have finished)
 */
async function refreshTokensWithCoalescing(
  currentTokens: TokenData,
): Promise<TokenData> {
  const fingerprint = generateFingerprint(currentTokens.refresh_token);

  // STEP 1: Check in-memory cache (same container)
  const cachedPromise = refreshCoalescer.get(fingerprint);
  if (cachedPromise) {
    console.log("[Auth] Using in-memory coalesced refresh");
    return await cachedPromise;
  }

  // STEP 2: Check cookie-based refresh state (cross-request)
  const existingState = await getRefreshState();

  if (existingState?.in_progress && existingState.fingerprint === fingerprint) {
    console.log("[Auth] Refresh in progress by another request, waiting...");

    // Wait for the other request to complete
    const refreshedTokens = await waitForRefreshCompletion(
      fingerprint,
      CONFIG.MAX_REFRESH_WAIT_MS,
    );

    if (refreshedTokens) {
      console.log("[Auth] Refresh completed by another request");
      return refreshedTokens;
    }

    console.log("[Auth] Wait timeout, attempting own refresh");
  }

  // STEP 3: Acquire refresh lock
  const attemptId = generateAttemptId();
  const refreshState: RefreshState = {
    in_progress: true,
    started_at: Date.now(),
    fingerprint,
    attempt_id: attemptId,
  };

  await setRefreshState(refreshState);

  // STEP 4: Create refresh promise and store in cache
  const refreshPromise = (async () => {
    try {
      // Double-check: Maybe another request just finished
      const latestTokens = await getTokensFromCookie();

      if (latestTokens && !needsRefresh(latestTokens)) {
        console.log("[Auth] Token already refreshed by another request");
        await clearRefreshState();
        return latestTokens;
      }

      console.log("[Auth] Performing token refresh");

      // Perform actual refresh with timeout
      const newTokens = await waitWithTimeout(
        performRefresh(currentTokens.refresh_token),
        CONFIG.REFRESH_TIMEOUT_MS,
        "Token refresh timeout",
      );

      // Store new tokens
      await setTokensInCookie(newTokens);
      await clearRefreshState();

      console.log("[Auth] Token refresh successful");

      return newTokens;
    } catch (error) {
      // Clear state on error
      await clearRefreshState();
      refreshCoalescer.clear(fingerprint);

      console.error("[Auth] Token refresh failed:", error);

      // Clear all cookies on refresh failure
      await clearAllCookies();

      throw new TokenRefreshError(
        error instanceof Error ? error.message : "Token refresh failed",
      );
    }
  })();

  // Store in in-memory cache
  refreshCoalescer.set(fingerprint, refreshPromise);

  return await refreshPromise;
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Get a valid access token (with automatic refresh)
 *
 * This is the main entry point for getting authenticated tokens.
 * It handles:
 * - Retrieving tokens from cookie
 * - Checking if refresh is needed
 * - Coordinating refresh across concurrent requests
 * - Returning valid access token
 */
export async function getValidAccessToken(): Promise<string> {
  const tokens = await getTokensFromCookie();

  if (!tokens) {
    throw new AuthenticationError("No session found");
  }

  // If token doesn't need refresh, return it immediately
  if (!needsRefresh(tokens)) {
    return tokens.access_token;
  }

  // Token needs refresh
  try {
    const refreshedTokens = await refreshTokensWithCoalescing(tokens);
    return refreshedTokens.access_token;
  } catch (error) {
    if (
      error instanceof TokenRefreshError ||
      error instanceof AuthenticationError
    ) {
      throw error;
    }
    throw new AuthenticationError("Session expired. Please login again.");
  }
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  try {
    await getValidAccessToken();
    return true;
  } catch {
    return false;
  }
}

/**
 * Get auth tokens (without refresh)
 */
export async function getAuthTokens(): Promise<TokenData | null> {
  return await getTokensFromCookie();
}

/**
 * Store auth tokens (login)
 */
export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  await setTokensInCookie({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

/**
 * Clear auth tokens (logout)
 */
export async function clearAuthTokens(): Promise<void> {
  await clearAllCookies();
}

/**
 * Manually trigger token refresh (optional)
 */
export async function refreshAuthToken(): Promise<TokenData> {
  const tokens = await getTokensFromCookie();

  if (!tokens) {
    throw new AuthenticationError("No session found");
  }

  return await refreshTokensWithCoalescing(tokens);
}

// =============================================================================
// API CLIENT FACTORIES
// =============================================================================

/**
 * Create API client for server-side usage
 *
 * Use this in:
 * - Server Components
 * - Server Actions
 * - Route Handlers (API routes)
 * - Middleware
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  try {
    const token = await getValidAccessToken();
    return new Client(CONFIG.BASE_URL, { auth: token });
  } catch (error) {
    throw new AuthenticationError("Unauthorized");
  }
}

/**
 * Create API client for client-side usage
 *
 * Use this in:
 * - Client Components
 * - Event handlers
 * - Client-side data fetching
 */
export function createClientApi(mode: "public" | "private" = "public"): Client {
  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  return new Client(CONFIG.BASE_URL, {
    auth: async () => {
      try {
        const token = await getValidAccessToken();
        if (!token) throw new Error("No token");
        return token;
      } catch (e) {
        throw new AuthenticationError("Session expired");
      }
    },
  });
}

// =============================================================================
// HEALTH CHECK / DEBUG UTILITIES (Development only)
// =============================================================================

/**
 * Get auth system status (for debugging)
 */
export async function getAuthStatus(): Promise<{
  hasTokens: boolean;
  isExpired: boolean;
  needsRefresh: boolean;
  refreshInProgress: boolean;
  expiresIn: number | null;
}> {
  const tokens = await getTokensFromCookie();
  const refreshState = await getRefreshState();

  if (!tokens) {
    return {
      hasTokens: false,
      isExpired: false,
      needsRefresh: false,
      refreshInProgress: refreshState?.in_progress ?? false,
      expiresIn: null,
    };
  }

  const now = Math.floor(Date.now() / 1000);
  const expiresIn = tokens.expires_at - now;

  return {
    hasTokens: true,
    isExpired: isExpired(tokens),
    needsRefresh: needsRefresh(tokens),
    refreshInProgress: refreshState?.in_progress ?? false,
    expiresIn: expiresIn > 0 ? expiresIn : 0,
  };
}
