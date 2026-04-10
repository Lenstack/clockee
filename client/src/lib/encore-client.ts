/**
 * Encore Client Wrapper
 * 
 * Creates configured Encore API clients with proper authentication handling.
 * Provides public (no auth) and private (with auth token) modes.
 */

import Client, { Local, Environment } from '@/generated/client';
import { authStore } from '@/stores/auth.store';

/**
 * API client mode
 * - public: No authentication required (sign-in, sign-up, etc.)
 * - private: Requires authentication token (user-specific operations)
 */
export type ApiMode = 'public' | 'private';

/**
 * Client configuration
 */
interface ClientConfig {
  /** Base URL for API calls */
  baseUrl?: string;
  /** Auth token (optional, will be retrieved from store if not provided) */
  authToken?: string | null;
  /** Custom fetch implementation */
  fetch?: typeof fetch;
  /** On unauthorized callback (401) */
  onUnauthorized?: () => void;
}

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
export async function createServerApi(mode: ApiMode = 'public'): Promise<Client> {
  // Get auth token for private mode
  let authToken: string | null = null;
  
  if (mode === 'private') {
    // Try to get token from multiple sources
    authToken = getAuthToken();
    
    if (!authToken) {
      // No token available, fall back to public mode
      console.warn('No auth token found, creating public API client');
      mode = 'public';
    }
  }

  const config: ClientConfig = {
    baseUrl: getBaseUrl(),
    authToken: mode === 'private' ? authToken : null,
    onUnauthorized: handleUnauthorized,
  };

  // Create client with auth token if available
  if (config.authToken) {
    return new Client(config.baseUrl, {
      auth: config.authToken,
      fetch: createFetchWrapper(config),
    });
  }

  // Create public client (no auth)
  return new Client(config.baseUrl);
}

/**
 * Get auth token from store or localStorage
 */
function getAuthToken(): string | null {
  // Try to get from Nanostore first
  const storeToken = authStore.token?.get?.();
  if (storeToken) {
    return storeToken;
  }

  // Fallback to localStorage
  try {
    const token = localStorage.getItem('auth_token');
    return token || null;
  } catch {
    return null;
  }
}

/**
 * Get base URL based on environment
 */
function getBaseUrl(): string {
  const mode = import.meta.env.MODE || import.meta.env.VITE_MODE || 'development';

  // Check for explicit base URL override
  const explicitUrl = import.meta.env.VITE_ENCORE_BASE_URL;
  if (explicitUrl) {
    return explicitUrl;
  }

  // Use environment-based URL
  switch (mode) {
    case 'production':
      return Environment('clockee-3m52');

    case 'preview': {
      const prNumber = import.meta.env.VITE_PR_NUMBER;
      if (prNumber) {
        return Environment(`pr${prNumber}`);
      }
      return Environment('clockee-3m52');
    }

    case 'staging':
      return Environment('staging');

    case 'development':
    default:
      return Local; // http://localhost:4000
  }
}

/**
 * Create fetch wrapper with error handling
 */
function createFetchWrapper(config: ClientConfig): typeof fetch {
  return async function wrappedFetch(
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    const response = await fetch(input, init);

    // Handle 401 Unauthorized
    if (response.status === 401 && config.onUnauthorized) {
      config.onUnauthorized();
    }

    // Handle other error status codes
    if (!response.ok) {
      console.error(`API Error: ${response.status} ${response.statusText}`);
    }

    return response;
  };
}

/**
 * Handle unauthorized access (401)
 */
function handleUnauthorized(): void {
  console.warn('API request unauthorized (401)');

  // Clear auth state
  authStore.token?.set?.(null);
  authStore.user?.set?.(null);

  // Clear localStorage
  try {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_refresh_token');
  } catch {
    // Ignore localStorage errors
  }

  // Redirect to sign-in (if in browser)
  if (typeof window !== 'undefined') {
    // Don't redirect immediately, let the calling code handle it
    // window.location.href = '/auth/sign-in';
  }

  // Dispatch custom event for components to listen to
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:unauthorized'));
  }
}

/**
 * Get public API client (no authentication)
 * 
 * Use for: sign-in, sign-up, forgot password, magic link, etc.
 */
export async function getPublicApi(): Promise<Client> {
  return createServerApi('public');
}

/**
 * Get private API client (with authentication)
 * 
 * Use for: user-specific operations, organization management, etc.
 * Will fall back to public mode if no auth token is available.
 */
export async function getPrivateApi(): Promise<Client> {
  return createServerApi('private');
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
  return createServerApi(hasAuth ? 'private' : 'public');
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
    console.error('Auth token validation failed:', error);
    return false;
  }
}

/**
 * Refresh auth token if near expiration
 * 
 * @param token - Current auth token
 * @returns New token if refreshed, null otherwise
 */
export async function refreshTokenIfNeeded(token: string): Promise<string | null> {
  // TODO: Implement token expiry check and refresh logic
  // For now, just return the current token
  return token;
}

export default createServerApi;
