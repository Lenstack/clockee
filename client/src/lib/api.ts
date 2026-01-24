import Client, { Environment, Local } from "@/generated/client";
import { cookies } from "next/headers";

// ============================================================================
// CONSTANTS & TYPES
// ============================================================================

const COOKIE_NAMES = {
  ACCESS: "cka",
  REFRESH: "ckr",
  EXPIRES: "cke",
} as const;

const TOKEN_BUFFER_SECONDS = 300; // Refresh 5min antes de expirar
const REFRESH_TOKEN_MAX_AGE = 14 * 24 * 60 * 60; // 14 días
const MAX_REFRESH_RETRIES = 2;
const REFRESH_TIMEOUT_MS = 10000;

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface TokenSet {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

// ============================================================================
// IN-MEMORY CACHE (Per-instance, edge-compatible)
// ============================================================================

class TokenCache {
  private static cache = new Map<
    string,
    { tokens: TokenSet; timestamp: number }
  >();
  private static readonly MAX_ENTRIES = 500;
  private static readonly CACHE_TTL_MS = 4 * 60 * 1000; // 4 minutos

  static set(key: string, tokens: TokenSet): void {
    // Auto-cleanup si hay demasiadas entradas
    if (this.cache.size >= this.MAX_ENTRIES) {
      const now = Date.now();
      for (const [k, v] of this.cache.entries()) {
        if (now - v.timestamp > this.CACHE_TTL_MS) {
          this.cache.delete(k);
        }
      }
    }

    this.cache.set(key, { tokens, timestamp: Date.now() });
  }

  static get(key: string): TokenSet | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const now = Date.now();

    // Expiró el cache
    if (now - entry.timestamp > this.CACHE_TTL_MS) {
      this.cache.delete(key);
      return null;
    }

    // Token expiró
    if (
      entry.tokens.expiresAt - Math.floor(Date.now() / 1000) <
      TOKEN_BUFFER_SECONDS
    ) {
      this.cache.delete(key);
      return null;
    }

    return entry.tokens;
  }

  static invalidate(key: string): void {
    this.cache.delete(key);
  }
}

// ============================================================================
// ENCRYPTION
// ============================================================================

let keyCache: CryptoKey | null = null;

const getKey = async (): Promise<CryptoKey> => {
  if (keyCache) return keyCache;

  const secret = process.env.COOKIE_SECRET;
  if (!secret) throw new Error("COOKIE_SECRET required");

  const material = new TextEncoder().encode(
    secret.padEnd(32, "0").slice(0, 32),
  );
  keyCache = await crypto.subtle.importKey(
    "raw",
    material,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );

  return keyCache;
};

const encrypt = async (text: string): Promise<string> => {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(text);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    data,
  );

  const combined = new Uint8Array(12 + encrypted.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encrypted), 12);

  return btoa(String.fromCharCode(...combined))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
};

const decrypt = async (cipher: string): Promise<string | null> => {
  try {
    const key = await getKey();
    const raw = cipher.replace(/-/g, "+").replace(/_/g, "/");
    const combined = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));

    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
};

// ============================================================================
// TOKEN OPERATIONS
// ============================================================================

const readTokensFromCookies = async (): Promise<TokenSet | null> => {
  const cookieStore = await cookies();

  const encAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;
  const encExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;

  if (!encAccess || !encRefresh || !encExpires) return null;

  const [accessToken, refreshToken, expiresStr] = await Promise.all([
    decrypt(encAccess),
    decrypt(encRefresh),
    decrypt(encExpires),
  ]);

  if (!accessToken || !refreshToken || !expiresStr) return null;

  const expiresAt = parseInt(expiresStr, 10);
  if (isNaN(expiresAt) || expiresAt <= 0) return null;

  return { accessToken, refreshToken, expiresAt };
};

const writeTokensToCookies = async (tokens: TokenResponse): Promise<void> => {
  const cookieStore = await cookies();
  const now = Math.floor(Date.now() / 1000);
  const maxAge = Math.max(60, tokens.expires_at - now);

  const [encAccess, encRefresh, encExpires] = await Promise.all([
    encrypt(tokens.access_token),
    encrypt(tokens.refresh_token),
    encrypt(String(tokens.expires_at)),
  ]);

  const opts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };

  cookieStore.set(COOKIE_NAMES.ACCESS, encAccess, { ...opts, maxAge });
  cookieStore.set(COOKIE_NAMES.REFRESH, encRefresh, {
    ...opts,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
  cookieStore.set(COOKIE_NAMES.EXPIRES, encExpires, { ...opts, maxAge });
};

const clearTokensFromCookies = async (): Promise<void> => {
  const cookieStore = await cookies();
  const opts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };

  cookieStore.set(COOKIE_NAMES.ACCESS, "", opts);
  cookieStore.set(COOKIE_NAMES.REFRESH, "", opts);
  cookieStore.set(COOKIE_NAMES.EXPIRES, "", opts);
};

const refreshTokens = async (
  refreshToken: string,
  baseUrl: string,
): Promise<TokenResponse | null> => {
  for (let attempt = 0; attempt <= MAX_REFRESH_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);

      const response = await fetch(`${baseUrl}/auth/refresh_token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: "no-store",
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (response.ok) {
        return await response.json();
      }

      // No reintentar si el refresh token es inválido
      if (response.status === 401 || response.status === 403) {
        return null;
      }

      // Reintentar en otros errores
      if (attempt < MAX_REFRESH_RETRIES) {
        await new Promise((r) => setTimeout(r, Math.pow(2, attempt) * 1000));
      }
    } catch (error) {
      // No reintentar si fue abort/timeout
      if (error instanceof Error && error.name === "AbortError") {
        return null;
      }

      // Reintentar en network errors
      if (attempt < MAX_REFRESH_RETRIES) {
        await new Promise((r) => setTimeout(r, Math.pow(2, attempt) * 1000));
      }
    }
  }

  return null;
};

// ============================================================================
// CORE: Ensure Valid Token (Reactive Refresh)
// ============================================================================

/**
 * Garantiza que hay un access token válido.
 * Si está por expirar o expiró, hace refresh automáticamente.
 * Si el refresh falla, limpia las cookies.
 */
const ensureValidToken = async (baseUrl: string): Promise<string | null> => {
  // 1. Intentar desde cache (ultra-fast path)
  const cacheKey = "user-session";
  const cached = TokenCache.get(cacheKey);
  if (cached) {
    return cached.accessToken;
  }

  // 2. Leer desde cookies
  const tokens = await readTokensFromCookies();
  if (!tokens) {
    return null; // No hay sesión
  }

  const now = Math.floor(Date.now() / 1000);
  const needsRefresh = tokens.expiresAt - now < TOKEN_BUFFER_SECONDS;

  // 3. Token válido - cachear y retornar
  if (!needsRefresh) {
    TokenCache.set(cacheKey, tokens);
    return tokens.accessToken;
  }

  // 4. Token expirado/próximo a expirar - hacer refresh
  const newTokens = await refreshTokens(tokens.refreshToken, baseUrl);

  if (!newTokens) {
    // Refresh falló - limpiar todo
    TokenCache.invalidate(cacheKey);
    await clearTokensFromCookies();
    return null;
  }

  // 5. Refresh exitoso - guardar y cachear
  await writeTokensToCookies(newTokens);
  TokenCache.set(cacheKey, {
    accessToken: newTokens.access_token,
    refreshToken: newTokens.refresh_token,
    expiresAt: newTokens.expires_at,
  });

  return newTokens.access_token;
};

// ============================================================================
// API CLIENT CON INTERCEPTOR
// ============================================================================

const getBaseUrl = (): string => {
  return process.env.NODE_ENV === "development"
    ? Local
    : Environment(process.env.NEXT_PUBLIC_ENV || "staging");
};

/**
 * Proxy que intercepta todas las llamadas y garantiza token válido
 */
class AuthenticatedApiProxy {
  private client: Client;
  private baseUrl: string;

  constructor(client: Client, baseUrl: string) {
    this.client = client;
    this.baseUrl = baseUrl;

    // Interceptar todos los recursos de la API
    return new Proxy(this, {
      get: (target, prop: string) => {
        // Si es una propiedad del proxy mismo, retornarla
        if (prop in target) {
          return target[prop as keyof typeof target];
        }

        // Si es un recurso de la API
        const resource = (this.client as any)[prop];
        if (!resource) return undefined;

        // Retornar proxy del recurso que intercepta métodos
        return new Proxy(resource, {
          get: (resourceTarget, method: string) => {
            const original = resourceTarget[method];

            // Si no es función, retornar tal cual
            if (typeof original !== "function") {
              return original;
            }

            // Interceptar la función para asegurar token válido
            return async (...args: any[]) => {
              // PASO CRÍTICO: Asegurar token válido antes de la petición
              const token = await ensureValidToken(this.baseUrl);

              if (!token) {
                throw new Error("Authentication required - session expired");
              }

              // Actualizar el token en el cliente
              (this.client as any).auth = token;

              // Ejecutar la petición original con token válido
              return original.apply(resourceTarget, args);
            };
          },
        });
      },
    });
  }

  // Exponer recursos comunes para TypeScript
  get agents() {
    return (this.client as any).agents;
  }
  get authentication() {
    return (this.client as any).authentication;
  }
  get integrations() {
    return (this.client as any).integrations;
  }
  get invoicing() {
    return (this.client as any).invoicing;
  }
  get messaging() {
    return (this.client as any).messaging;
  }
  get notifications() {
    return (this.client as any).notifications;
  }
  get payments() {
    return (this.client as any).payments;
  }
  get reviews() {
    return (this.client as any).reviews;
  }
  get scheduling() {
    return (this.client as any).scheduling;
  }
  get subscriptions() {
    return (this.client as any).subscriptions;
  }
  get usage() {
    return (this.client as any).usage;
  }
}

/**
 * Crea un cliente API.
 * - "public": Sin autenticación
 * - "private": Con autenticación reactiva (valida/refresca automáticamente)
 */
const createApi = async (
  mode: "public" | "private" = "public",
): Promise<Client | AuthenticatedApiProxy> => {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    return new Client(baseUrl, {});
  }

  // Para API privada, obtener token inicial
  const token = await ensureValidToken(baseUrl);

  if (!token) {
    throw new Error("Authentication required - no valid session found");
  }

  const client = new Client(baseUrl, { auth: token });
  return new AuthenticatedApiProxy(client, baseUrl) as any;
};

// ============================================================================
// UTILITIES
// ============================================================================

const checkAuthenticated = async (): Promise<boolean> => {
  const cacheKey = "user-session";
  const cached = TokenCache.get(cacheKey);
  if (cached) return true;

  const tokens = await readTokensFromCookies();
  if (!tokens) return false;

  const now = Math.floor(Date.now() / 1000);
  return tokens.expiresAt > now;
};

const forceTokenRefresh = async (): Promise<boolean> => {
  const baseUrl = getBaseUrl();
  const tokens = await readTokensFromCookies();

  if (!tokens) return false;

  const newTokens = await refreshTokens(tokens.refreshToken, baseUrl);

  if (!newTokens) {
    TokenCache.invalidate("user-session");
    await clearTokensFromCookies();
    return false;
  }

  await writeTokensToCookies(newTokens);
  TokenCache.set("user-session", {
    accessToken: newTokens.access_token,
    refreshToken: newTokens.refresh_token,
    expiresAt: newTokens.expires_at,
  });

  return true;
};

// ============================================================================
// EXPORTS
// ============================================================================

export { createApi, type TokenResponse };

export const saveTokens = writeTokensToCookies;

export const clearTokens = async (): Promise<void> => {
  TokenCache.invalidate("user-session");
  await clearTokensFromCookies();
};

export const getTokens = async (): Promise<{
  accessToken: string;
  refreshToken: string;
} | null> => {
  const tokens = await readTokensFromCookies();
  if (!tokens) return null;
  return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
};

export const isAuthenticated = checkAuthenticated;

export const refreshSession = forceTokenRefresh;
