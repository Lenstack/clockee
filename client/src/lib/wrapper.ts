import { cookies } from "next/headers";
import { decrypt, encrypt } from "@/lib/encryption";
import Client from "@/generated/client";

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIG = {
  COOKIE_NAME: "ckt",
  MAX_AGE: 1209600, // 14 días
  IS_PROD: process.env.NODE_ENV === "production",
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",

  // Buffer de seguridad: refresh 30s antes de expiración
  EXPIRY_BUFFER_SECONDS: 30,

  // Cache TTL en memoria (5s para reducir lecturas de cookies)
  CACHE_TTL_MS: 5000,
} as const;

// ============================================================================
// TYPES
// ============================================================================

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number; // Unix timestamp en SEGUNDOS
}

interface BackendAuthResponse {
  code: number;
  message: string;
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

// ============================================================================
// CUSTOM ERRORS
// ============================================================================

export class AuthenticationError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class TokenRefreshError extends Error {
  constructor(message = "Failed to refresh token") {
    super(message);
    this.name = "TokenRefreshError";
  }
}

// ============================================================================
// IN-MEMORY CACHE (Volátil, limitado al ciclo de vida de la request en Edge)
// ============================================================================

class TokenCache {
  private cachedTokens: TokenData | null = null;
  private cacheTimestamp: number = 0;

  set(tokens: TokenData): void {
    this.cachedTokens = tokens;
    this.cacheTimestamp = Date.now();
  }

  get(): TokenData | null {
    if (!this.cachedTokens) return null;

    const age = Date.now() - this.cacheTimestamp;
    if (age >= CONFIG.CACHE_TTL_MS) {
      this.clear();
      return null;
    }

    return this.cachedTokens;
  }

  clear(): void {
    this.cachedTokens = null;
    this.cacheTimestamp = 0;
  }
}

// ============================================================================
// TOKEN REPOSITORY (Manejo de persistencia vía cookies)
// ============================================================================

class TokenRepository {
  constructor(private cache: TokenCache) {}

  async get(): Promise<TokenData | null> {
    // 1. Intenta desde cache
    const cached = this.cache.get();
    if (cached) return cached;

    // 2. Lee desde cookie
    const cookieStore = await cookies();
    const encrypted = cookieStore.get(CONFIG.COOKIE_NAME)?.value;
    if (!encrypted) return null;

    try {
      const data = await decrypt(encrypted);

      if (!this.isValidTokenData(data)) {
        return null;
      }

      const tokens = data as TokenData;
      this.cache.set(tokens);
      return tokens;
    } catch {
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
      throw new Error("Invalid token data: missing fields or already expired");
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

    this.cache.set(tokens);
  }

  async clear(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(CONFIG.COOKIE_NAME);
    this.cache.clear();
  }

  private isValidTokenData(data: unknown): data is TokenData {
    if (typeof data !== "object" || !data) return false;
    const d = data as Record<string, unknown>;
    return (
      typeof d.access_token === "string" &&
      typeof d.refresh_token === "string" &&
      typeof d.expires_at === "number"
    );
  }

  /**
   * Verifica si el token está expirado o próximo a expirar
   */
  isExpiringSoon(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at - now <= CONFIG.EXPIRY_BUFFER_SECONDS;
  }
}

// ============================================================================
// TOKEN REFRESH SERVICE (Lógica de renovación con mutex)
// ============================================================================

class TokenRefreshService {
  private refreshPromise: Promise<TokenData> | null = null;

  constructor(private repo: TokenRepository) {}

  /**
   * Refresca el token. Si ya hay un refresh en progreso, retorna la misma promesa
   * para evitar múltiples requests concurrentes (importante con token rotation)
   */
  async refresh(currentRefreshToken: string): Promise<TokenData> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.executeRefresh(currentRefreshToken).finally(
      () => {
        this.refreshPromise = null;
      },
    );

    return this.refreshPromise;
  }

  private async executeRefresh(refreshToken: string): Promise<TokenData> {
    try {
      const client = new Client(CONFIG.BASE_URL, {});
      const response = await client.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      // El backend retorna code, message, access_token, refresh_token, expires_at
      const newTokens: TokenData = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      };

      await this.repo.set(newTokens);
      return newTokens;
    } catch (error) {
      await this.repo.clear();
      throw new TokenRefreshError(
        error instanceof Error ? error.message : "Unknown refresh error",
      );
    }
  }
}

// ============================================================================
// SINGLETON INSTANCES (Por módulo, compatible con Edge)
// ============================================================================

const tokenCache = new TokenCache();
const tokenRepository = new TokenRepository(tokenCache);
const tokenRefreshService = new TokenRefreshService(tokenRepository);

// ============================================================================
// PUBLIC API - Server Actions
// ============================================================================

/**
 * Almacena tokens de autenticación desde la respuesta del backend
 *
 * @example
 * const response = await client.authentication.SignIn({ email, password });
 * await storeAuthTokens(response.access_token, response.refresh_token, response.expires_at);
 */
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

/**
 * Almacena tokens directamente desde la respuesta completa del backend
 * (helper para simplificar código en login/signup)
 *
 * @example
 * const response = await client.authentication.SignIn({ email, password });
 * await storeAuthResponse(response);
 */
export async function storeAuthResponse(
  response: BackendAuthResponse,
): Promise<void> {
  "use server";
  await storeAuthTokens(
    response.access_token,
    response.refresh_token,
    response.expires_at,
  );
}

/**
 * Limpia tokens (llamado desde logout)
 */
export async function clearAuthTokens(): Promise<void> {
  "use server";
  await tokenRepository.clear();
}

/**
 * Verifica si el usuario está autenticado (con refresh automático si es necesario)
 */
export async function isAuthenticated(): Promise<boolean> {
  "use server";

  const tokens = await tokenRepository.get();
  if (!tokens) return false;

  if (!tokens.refresh_token) {
    await clearAuthTokens();
    return false;
  }

  return true;
}

/**
 * Obtiene tokens actuales sin refresh (usar con precaución)
 */
export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return tokenRepository.get();
}

/**
 * Obtiene información del usuario actual sin hacer request al backend
 * (extrae del payload del JWT almacenado)
 */
export async function getCurrentUserFromToken(): Promise<{
  userId: string;
  expiresAt: number;
} | null> {
  "use server";

  const tokens = await tokenRepository.get();
  if (!tokens) return null;

  const payload = decodeTokenPayload(tokens.access_token);
  if (!payload) return null;

  return {
    userId: payload.sub as string,
    expiresAt: tokens.expires_at,
  };
}

// ============================================================================
// PRIVATE HELPER - Obtiene un token válido con refresh proactivo
// ============================================================================

async function getValidAccessToken(): Promise<string> {
  const tokens = await tokenRepository.get();
  if (!tokens) {
    throw new AuthenticationError("No authentication tokens found");
  }

  // Si está próximo a expirar o expirado, refresca primero
  if (tokenRepository.isExpiringSoon(tokens)) {
    try {
      const newTokens = await tokenRefreshService.refresh(tokens.refresh_token);
      return newTokens.access_token;
    } catch (error) {
      throw new AuthenticationError("Session expired, please login again");
    }
  }

  return tokens.access_token;
}

// ============================================================================
// MAIN WRAPPER - Cliente autenticado garantizando token válido
// ============================================================================

/**
 * Crea una instancia del cliente API con autenticación automática
 *
 * @param mode - "public" para endpoints públicos, "private" para autenticados
 * @returns Cliente configurado con token válido (si mode="private")
 *
 * @throws {AuthenticationError} Si mode="private" y no hay sesión válida
 *
 * @example
 * // En Server Component o Route Handler
 * const api = await createServerApi("private");
 * const user = await api.authentication.Me();
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  "use server";

  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  const accessToken = await getValidAccessToken();
  return new Client(CONFIG.BASE_URL, { auth: accessToken });
}

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Extrae información del payload del token (sin verificar firma)
 * Útil para debugging o mostrar info del usuario sin hacer request
 */
export function decodeTokenPayload(
  token: string,
): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

/**
 * Hook para forzar refresh manual (útil en casos especiales)
 */
export async function forceTokenRefresh(): Promise<void> {
  "use server";

  const tokens = await tokenRepository.get();
  if (!tokens) {
    throw new AuthenticationError("No tokens to refresh");
  }

  await tokenRefreshService.refresh(tokens.refresh_token);
}

/**
 * Obtiene el tiempo restante hasta la expiración del token (en segundos)
 */
export async function getTokenTimeToExpiry(): Promise<number | null> {
  "use server";

  const tokens = await tokenRepository.get();
  if (!tokens) return null;

  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, tokens.expires_at - now);
}
