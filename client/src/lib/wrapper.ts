import { cookies } from "next/headers";
import { decrypt, encrypt } from "@/lib/encryption";
import Client from "@/generated/client";
import { NextRequest, NextResponse } from "next/server";

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIG = {
  COOKIE_NAME: "ckt",
  MAX_AGE: 1209600, // 14 días
  IS_PROD: process.env.NODE_ENV === "production",
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  EXPIRY_BUFFER_SECONDS: 30,
  CACHE_TTL_MS: 5000,
} as const;

// ============================================================================
// TYPES
// ============================================================================

export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface AuthResponse {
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
// IN-MEMORY CACHE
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
// TOKEN REPOSITORY
// ============================================================================

class TokenRepository {
  constructor(private cache: TokenCache) {}

  async get(): Promise<TokenData | null> {
    const cached = this.cache.get();
    if (cached) return cached;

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

  isExpiringSoon(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at - now <= CONFIG.EXPIRY_BUFFER_SECONDS;
  }

  isExpired(tokens: TokenData): boolean {
    const now = Math.floor(Date.now() / 1000);
    return tokens.expires_at <= now;
  }
}

// ============================================================================
// TOKEN REFRESH SERVICE
// ============================================================================

class TokenRefreshService {
  private refreshPromise: Promise<TokenData> | null = null;

  constructor(private repo: TokenRepository) {}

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
// SINGLETON INSTANCES
// ============================================================================

const tokenCache = new TokenCache();
const tokenRepository = new TokenRepository(tokenCache);
const tokenRefreshService = new TokenRefreshService(tokenRepository);

// ============================================================================
// UTILITIES
// ============================================================================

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

// ============================================================================
// PUBLIC API - Server Actions
// ============================================================================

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

export async function storeAuthResponse(response: AuthResponse): Promise<void> {
  "use server";
  await storeAuthTokens(
    response.access_token,
    response.refresh_token,
    response.expires_at,
  );
}

export async function clearAuthTokens(): Promise<void> {
  "use server";
  await tokenRepository.clear();
}

/**
 * Verifica si el usuario está autenticado y REFRESCA el token si es necesario.
 * Esta función DEBE ser llamada desde el middleware, ya que necesita poder modificar cookies.
 *
 * @returns true si está autenticado (y se refrescó el token si era necesario), false si no
 *
 * @example
 * // En middleware.ts
 * const authenticated = await isAuthenticated();
 * if (!authenticated) {
 *   return NextResponse.redirect(new URL('/login', req.url));
 * }
 */
export async function isAuthenticated(): Promise<boolean> {
  "use server";

  const tokens = await tokenRepository.get();
  if (!tokens) return false;

  if (!tokens.refresh_token) {
    await clearAuthTokens();
    return false;
  }

  // REFRESH AUTOMÁTICO: Si el token está expirado o próximo a expirar
  if (
    tokenRepository.isExpired(tokens) ||
    tokenRepository.isExpiringSoon(tokens)
  ) {
    try {
      // Esto modificará las cookies con el nuevo token
      await tokenRefreshService.refresh(tokens.refresh_token);
      return true;
    } catch (error) {
      console.error("Failed to refresh token in isAuthenticated:", error);
      // Si falla el refresh, limpiar tokens
      await clearAuthTokens();
      return false;
    }
  }

  return true;
}

export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return tokenRepository.get();
}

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

/**
 * Crea un cliente API autenticado.
 * IMPORTANTE: Asegúrate de llamar a isAuthenticated() antes en el middleware
 * para que el token esté fresco.
 *
 * @example
 * // En middleware, primero:
 * await isAuthenticated(); // Refresca el token si es necesario
 *
 * // Luego en tu Server Component:
 * const api = await createServerApi("private");
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  "use server";

  if (mode === "public") {
    return new Client(CONFIG.BASE_URL, {});
  }

  const tokens = await tokenRepository.get();
  if (!tokens) {
    throw new AuthenticationError("No authentication tokens found");
  }

  // El token ya debería estar fresco gracias a isAuthenticated() en el middleware
  return new Client(CONFIG.BASE_URL, { auth: tokens.access_token });
}

export async function forceTokenRefresh(): Promise<void> {
  "use server";
  const tokens = await tokenRepository.get();
  if (!tokens) {
    throw new AuthenticationError("No tokens to refresh");
  }
  await tokenRefreshService.refresh(tokens.refresh_token);
}

export async function getTokenTimeToExpiry(): Promise<number | null> {
  "use server";
  const tokens = await tokenRepository.get();
  if (!tokens) return null;

  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, tokens.expires_at - now);
}

// ============================================================================
// ROUTE HANDLERS
// ============================================================================

/**
 * POST /api/auth/refresh
 * Endpoint para refrescar tokens de autenticación manualmente
 */
export async function refreshHandler(req: NextRequest): Promise<NextResponse> {
  try {
    const tokens = await tokenRepository.get();

    if (!tokens || !tokens.refresh_token) {
      return NextResponse.json(
        { error: "No refresh token found" },
        { status: 401 },
      );
    }

    const newTokens = await tokenRefreshService.refresh(tokens.refresh_token);

    return NextResponse.json({
      access_token: newTokens.access_token,
      refresh_token: newTokens.refresh_token,
      expires_at: newTokens.expires_at,
    });
  } catch (error) {
    console.error("Token refresh error:", error);

    if (error instanceof TokenRefreshError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/auth/session
 * Endpoint para obtener información de la sesión actual
 */
export async function sessionHandler(req: NextRequest): Promise<NextResponse> {
  try {
    const tokens = await tokenRepository.get();

    if (!tokens) {
      return NextResponse.json({ session: null }, { status: 200 });
    }

    const payload = decodeTokenPayload(tokens.access_token);

    return NextResponse.json({
      session: {
        userId: payload?.sub,
        expiresAt: tokens.expires_at,
        accessToken: tokens.access_token,
      },
    });
  } catch (error) {
    console.error("Session check error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/auth/sign-out
 * Endpoint para cerrar sesión
 */
export async function signOutHandler(req: NextRequest): Promise<NextResponse> {
  try {
    await tokenRepository.clear();

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error("Sign out error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
