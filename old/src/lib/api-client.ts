/**
 * Tenant-Aware API Client Singleton
 * 
 * This client automatically injects authentication and organization headers
 * into every API request, ensuring proper multi-tenant isolation.
 * 
 * Usage:
 *   const api = getApiClient();
 *   const response = await api.organizations.GetOrganizations({ page: 1, limit: 20 });
 */

import Client, { Local, type ClientOptions } from '@/generated/client';
import { $auth, setAuth, clearAuth } from '@/stores/(auth)/auth';
import { $currentOrganizationId } from '@/stores/(organization)/organization.store';

let refreshPromise: Promise<void> | null = null;

/**
 * Check if token is expired (with 30-second buffer)
 */
function isExpired(expiresAt: number): boolean {
  return Date.now() / 1000 >= expiresAt - 30;
}

/**
 * Refresh access token using refresh token
 */
async function refreshAccessToken(): Promise<void> {
  const auth = $auth.get();
  if (!auth) throw new Error('No auth state to refresh');

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const refreshClient = new Client(Local, {});
        const res = await refreshClient.authentication.RefreshToken({
          refresh_token: auth.refreshToken,
        });

        setAuth({
          accessToken: res.access_token,
          refreshToken: res.refresh_token,
          expiresAt: res.expires_at,
        });
      } catch (error) {
        // Failed to refresh - clear auth and redirect to login
        clearAuth();
        throw error;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  await refreshPromise;
}

/**
 * Tenant-Aware API Client Singleton
 */
class TenantAwareClient {
  private static instance: TenantAwareClient;
  private client: Client;

  private constructor() {
    this.client = new Client(Local, {
      fetcher: this.tenantAwareFetcher.bind(this),
    });
  }

  public static getInstance(): TenantAwareClient {
    if (!TenantAwareClient.instance) {
      TenantAwareClient.instance = new TenantAwareClient();
    }
    return TenantAwareClient.instance;
  }

  /**
   * Custom fetcher that injects auth + tenant headers
   */
  private async tenantAwareFetcher(
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    const auth = $auth.get();
    const orgId = $currentOrganizationId.get();

    if (!auth) {
      throw new Error('Not authenticated - cannot make private API request');
    }

    // Refresh token if expired
    if (isExpired(auth.expiresAt)) {
      await refreshAccessToken();
    }

    const updatedAuth = $auth.get();
    if (!updatedAuth) {
      throw new Error('Auth state lost during token refresh');
    }

    // Merge headers with tenant context
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${updatedAuth.accessToken}`);

    // CRITICAL: Inject organization ID for multi-tenancy
    // This ensures backend can enforce tenant isolation
    if (orgId && orgId !== '') {
      headers.set('X-Organization-ID', orgId);
    }

    return fetch(input, {
      ...init,
      headers,
    });
  }

  /**
   * Get the configured Encore client instance
   */
  public getClient(): Client {
    return this.client;
  }

  /**
   * Get a public client (no auth/org headers)
   * Use for public endpoints like sign-in, sign-up, magic links
   */
  public getPublicClient(): Client {
    return new Client(Local, {});
  }
}

// Export singleton instance
export const tenantAwareClient = TenantAwareClient.getInstance();

/**
 * Get the tenant-aware API client instance
 * 
 * @example
 * const api = getApiClient();
 * const orgs = await api.organizations.GetOrganizations({ page: 1 });
 */
export const getApiClient = (): Client => tenantAwareClient.getClient();

/**
 * Get a public API client (no auth headers)
 * 
 * @example
 * const api = getPublicApiClient();
 * await api.authentication.SignIn({ email, password });
 */
export const getPublicApiClient = (): Client => tenantAwareClient.getPublicClient();

/**
 * Legacy API function for backward compatibility
 * Will be deprecated in favor of getApiClient()
 */
export async function createServerApi(mode: 'public' | 'private' = 'public'): Promise<Client> {
  if (mode === 'public') {
    return getPublicApiClient();
  }
  return getApiClient();
}
