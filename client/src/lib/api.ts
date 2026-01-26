import Client from "@/generated/client";
import { cookies } from "next/headers";
import { encrypt, decrypt } from "@/lib/encryption";

const TOKEN_COOKIE_NAME = "ckt";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const REFRESH_BUFFER = 5 * 60; // 5 minutes

interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

/**
 * 1. IMPLEMENTACIÓN MUTEX
 * Una clase simple para garantizar que solo una sección de código se ejecute a la vez.
 */
class Mutex {
  private queue: Array<() => void> = [];
  private locked = false;

  async acquire(): Promise<() => void> {
    // Esperar activamente si ya está bloqueado
    while (this.locked) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }

    // Adquirir el bloqueo
    this.locked = true;
    return () => this.release();
  }

  private release() {
    // Si hay alguien esperando, pasarle el turno
    if (this.queue.length > 0) {
      const nextResolve = this.queue.shift()!;
      nextResolve();
    } else {
      // Nadie espera, liberar
      this.locked = false;
    }
  }
}

/**
 * Genera un fingerprint único para el token de refresco
 */
function generateFingerprint(refreshToken: string): string {
  let hash = 0;
  for (let i = 0; i < refreshToken.length; i++) {
    const char = refreshToken.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Repositorio de Tokens
 */
class TokenRepository {
  async get(): Promise<TokenData | null> {
    try {
      const cookieStore = await cookies();
      const encrypted = cookieStore.get(TOKEN_COOKIE_NAME)?.value;
      if (!encrypted) return null;

      const tokens: TokenData = await decrypt(encrypted);

      if (!tokens.access_token || !tokens.refresh_token) {
        await this.clear();
        return null;
      }
      return tokens;
    } catch (error) {
      console.error("Token get error:", error);
      await this.clear();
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

  async clear(): Promise<void> {
    try {
      const cookieStore = await cookies();
      cookieStore.delete(TOKEN_COOKIE_NAME);
    } catch (error) {
      console.error("Token clear error:", error);
    }
  }

  isExpired(tokens: TokenData): boolean {
    return Math.floor(Date.now() / 1000) >= tokens.expires_at;
  }

  needsRefresh(tokens: TokenData): boolean {
    return tokens.expires_at - Math.floor(Date.now() / 1000) < REFRESH_BUFFER;
  }
}

/**
 * Servicio de Refresco de Token con Mutex
 */
class TokenRefreshService {
  private repo = new TokenRepository();

  // Mapa de mutexes: un bloqueo diferente por cada token único
  private static locks = new Map<string, Mutex>();

  async refresh(refreshToken: string): Promise<TokenData> {
    const fingerprint = generateFingerprint(refreshToken);

    console.log(`🔍 [${fingerprint}] Iniciando secuencia de refresh...`);

    // 1. Obtener o crear el Mutex para este token específico
    let mutex = TokenRefreshService.locks.get(fingerprint);
    if (!mutex) {
      mutex = new Mutex();
      TokenRefreshService.locks.set(fingerprint, mutex);
    }

    // 2. Adquirir el bloqueo (Esto espera si otro proceso ya está refrescando ESTE token)
    const release = await mutex.acquire();

    try {
      console.log(
        `🔒 [${fingerprint}] Lock adquirido. Ejecutando refresh exclusivo.`,
      );

      // 3. DOBLE VERIFICACIÓN (Double-Check Locking)
      // Mientras esperábamos el lock, es posible que otra solicitud haya terminado el refresh.
      // Verificamos de nuevo si el token ya es válido.
      const currentTokens = await this.repo.get();
      if (currentTokens && !this.repo.needsRefresh(currentTokens)) {
        console.log(
          `✅ [${fingerprint}] Token ya fue refrescado por otro proceso. Reutilizando.`,
        );
        return currentTokens;
      }

      // 4. Si llegamos aquí, es responsabilidad de ESTA solicitud refrescar el token.
      console.log(`📡 [${fingerprint}] Llamando a la API de autenticación...`);

      const baseUrl = getBaseUrl();
      const client = new Client(baseUrl, {});
      const response = await client.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      const newTokens: TokenData = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      };

      await this.repo.set(newTokens);
      console.log(`💾 [${fingerprint}] Nuevo token guardado exitosamente.`);

      return newTokens;
    } catch (error) {
      console.error(`❌ [${fingerprint}] Error crítico en refresh:`, error);
      await this.repo.clear();
      throw error;
    } finally {
      // 5. Liberar el bloqueo SIEMPRE
      release();
      console.log(`🔓 [${fingerprint}] Lock liberado.`);
    }
  }
}

/**
 * Token Manager
 */
class TokenManager {
  private repo = new TokenRepository();
  private refreshService = new TokenRefreshService();

  async getValidToken(): Promise<string> {
    const tokens = await this.repo.get();

    if (!tokens) {
      throw new Error("Authentication required");
    }

    if (!this.repo.isExpired(tokens) && !this.repo.needsRefresh(tokens)) {
      const timeLeft = tokens.expires_at - Math.floor(Date.now() / 1000);
      return tokens.access_token;
    }

    // Token necesita refresco
    try {
      const refreshed = await this.refreshService.refresh(tokens.refresh_token);
      return refreshed.access_token;
    } catch (error) {
      await this.repo.clear();
      throw new Error("Session expired - please sign in again");
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.getValidToken();
      return true;
    } catch {
      return false;
    }
  }
}

// Singleton instances
const tokenManager = new TokenManager();
const tokenRepo = new TokenRepository();

/**
 * Public API
 */
export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  const token = await tokenManager.getValidToken();
  return new Client(baseUrl, { auth: token });
}

export function createClientApi(mode: "public" | "private" = "public"): Client {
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

export async function getValidAccessToken(): Promise<string | null> {
  "use server";
  try {
    return await tokenManager.getValidToken();
  } catch {
    return null;
  }
}

export async function storeAuthTokens(
  accessToken: string,
  refreshToken: string,
  expiresAt: number,
): Promise<void> {
  "use server";
  await tokenRepo.set({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
}

export async function clearAuthTokens(): Promise<void> {
  "use server";
  await tokenRepo.clear();
}

export async function getAuthTokens(): Promise<TokenData | null> {
  "use server";
  return tokenRepo.get();
}

export async function isAuthenticated(): Promise<boolean> {
  "use server";
  return tokenManager.isAuthenticated();
}

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}
