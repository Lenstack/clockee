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
 * Singleton Pattern - Refresh Lock Manager
 * Previene múltiples refresh simultáneos usando cookies como lock
 */
class RefreshLockManager {
  private static instance: RefreshLockManager;

  private constructor() {}

  static getInstance(): RefreshLockManager {
    if (!RefreshLockManager.instance) {
      RefreshLockManager.instance = new RefreshLockManager();
    }
    return RefreshLockManager.instance;
  }

  async acquireLock(): Promise<boolean> {
    const cookieStore = await cookies();
    const existingLock = cookieStore.get(REFRESH_LOCK_COOKIE_NAME);

    if (existingLock) {
      const lockTime = parseInt(existingLock.value);
      const now = Date.now();

      // Si el lock es muy antiguo (timeout), lo liberamos
      if (now - lockTime > LOCK_TIMEOUT) {
        await this.releaseLock();
        return this.acquireLock();
      }

      return false; // Lock ya existe y es válido
    }

    // Crear nuevo lock
    cookieStore.set(REFRESH_LOCK_COOKIE_NAME, Date.now().toString(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30, // 30 segundos
      path: "/",
    });

    return true;
  }

  async releaseLock(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(REFRESH_LOCK_COOKIE_NAME);
  }

  async waitForLock(maxRetries: number = 5): Promise<void> {
    let retries = 0;
    while (retries < maxRetries) {
      const cookieStore = await cookies();
      const lock = cookieStore.get(REFRESH_LOCK_COOKIE_NAME);

      if (!lock) {
        return; // Lock liberado
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
      retries++;
    }

    // Si después de esperar aún hay lock, lo forzamos a liberar
    await this.releaseLock();
  }
}

/**
 * Strategy Pattern - Token Validation Strategy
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
 * Repository Pattern - Token Repository
 */
class TokenRepository {
  private static instance: TokenRepository;
  private validationStrategy: TokenValidationStrategy;

  private constructor() {
    this.validationStrategy = new DefaultTokenValidationStrategy();
  }

  static getInstance(): TokenRepository {
    if (!TokenRepository.instance) {
      TokenRepository.instance = new TokenRepository();
    }
    return TokenRepository.instance;
  }

  async getTokens(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encryptedTokens = cookieStore.get(TOKEN_COOKIE_NAME)?.value;

      if (!encryptedTokens) {
        return null;
      }

      const tokens: TokenData = await decrypt(encryptedTokens);

      // Validar estructura de tokens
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
 * Service Pattern - Token Refresh Service
 */
class TokenRefreshService {
  private static instance: TokenRefreshService;
  private lockManager: RefreshLockManager;
  private tokenRepository: TokenRepository;

  private constructor() {
    this.lockManager = RefreshLockManager.getInstance();
    this.tokenRepository = TokenRepository.getInstance();
  }

  static getInstance(): TokenRefreshService {
    if (!TokenRefreshService.instance) {
      TokenRefreshService.instance = new TokenRefreshService();
    }
    return TokenRefreshService.instance;
  }

  async refreshTokens(
    refreshToken: string,
    baseUrl: string,
  ): Promise<TokenData> {
    // Intentar adquirir lock
    const hasLock = await this.lockManager.acquireLock();

    if (!hasLock) {
      // Otro proceso está refresheando, esperar
      await this.lockManager.waitForLock();

      // Verificar si ya se refreshearon los tokens
      const tokens = await this.tokenRepository.getTokens();
      if (tokens && !this.tokenRepository.needsRefresh(tokens)) {
        return tokens;
      }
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
    } finally {
      await this.lockManager.releaseLock();
    }
  }
}

/**
 * Factory Pattern - API Client Factory
 */
class ApiClientFactory {
  private static instance: ApiClientFactory;
  private tokenRepository: TokenRepository;
  private refreshService: TokenRefreshService;

  private constructor() {
    this.tokenRepository = TokenRepository.getInstance();
    this.refreshService = TokenRefreshService.getInstance();
  }

  static getInstance(): ApiClientFactory {
    if (!ApiClientFactory.instance) {
      ApiClientFactory.instance = new ApiClientFactory();
    }
    return ApiClientFactory.instance;
  }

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

    // Verificar y refrescar si es necesario
    if (this.tokenRepository.needsRefresh(tokens)) {
      const newTokens = await this.refreshService.refreshTokens(
        tokens.refresh_token,
        baseUrl,
      );
      return new Client(baseUrl, { auth: newTokens.access_token });
    }

    return new Client(baseUrl, {
      auth: async () => {
        const currentTokens = await this.tokenRepository.getTokens();

        if (!currentTokens) {
          throw new Error("Authentication required");
        }

        // Verificar validez antes de cada request
        const now = Math.floor(Date.now() / 1000);
        if (currentTokens.expires_at <= now) {
          const refreshed = await this.refreshService.refreshTokens(
            currentTokens.refresh_token,
            baseUrl,
          );
          return refreshed.access_token;
        }

        return currentTokens.access_token;
      },
    });
  }

  createClientApi(mode: "public" | "private" = "public"): Client {
    const baseUrl = getBaseUrl();

    if (mode === "public") {
      return new Client(baseUrl, {});
    }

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
 * Server-side API client creator with automatic token refresh
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  const factory = ApiClientFactory.getInstance();
  return factory.createServerClient(mode);
}

/**
 * Client-side API client creator with automatic token refresh
 */
export function createClientApi(mode: "public" | "private" = "public"): Client {
  const factory = ApiClientFactory.getInstance();
  return factory.createClientApi(mode);
}

/**
 * Server action to get valid access token (for client components)
 */
export async function getValidAccessToken(): Promise<string | null> {
  "use server";

  const tokenRepository = TokenRepository.getInstance();
  const refreshService = TokenRefreshService.getInstance();

  const tokens = await tokenRepository.getTokens();
  if (!tokens) {
    return null;
  }

  if (tokenRepository.needsRefresh(tokens)) {
    try {
      const baseUrl = getBaseUrl();
      const refreshed = await refreshService.refreshTokens(
        tokens.refresh_token,
        baseUrl,
      );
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

  const tokenRepository = TokenRepository.getInstance();
  await tokenRepository.setTokens({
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

  const tokenRepository = TokenRepository.getInstance();
  const lockManager = RefreshLockManager.getInstance();

  await lockManager.releaseLock();
  await tokenRepository.clearTokens();
}

/**
 * Get current authentication tokens (decrypted)
 */
export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";

  const tokenRepository = TokenRepository.getInstance();
  return tokenRepository.getTokens();
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  "use server";

  const tokenRepository = TokenRepository.getInstance();
  const refreshService = TokenRefreshService.getInstance();

  const tokens = await tokenRepository.getTokens();

  if (!tokens) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);

  if (tokens.expires_at > now) {
    return true;
  }

  try {
    const baseUrl = getBaseUrl();
    await refreshService.refreshTokens(tokens.refresh_token, baseUrl);
    return true;
  } catch (error) {
    await tokenRepository.clearTokens();
    return false;
  }
}

/**
 * Get base URL for API
 */
function getBaseUrl(): string {
  if (typeof window === "undefined") {
    return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}
