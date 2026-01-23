import Client, { Environment, Local } from "@/generated/client";
import { cookies } from "next/headers";

// Nombres de cookies encriptadas
const COOKIE_NAMES = {
  ACCESS: "cka", // Cookie Access
  REFRESH: "ckr", // Cookie Refresh
  EXPIRES: "cke", // Cookie Expires
} as const;

// Secret para encriptar cookies (debe estar en .env)
const getSecret = (): Uint8Array => {
  const secret = process.env.COOKIE_SECRET;
  if (!secret) {
    throw new Error("COOKIE_SECRET environment variable is required");
  }
  // Derivar una clave de 256 bits del secret
  return new TextEncoder().encode(secret.padEnd(32, "0").slice(0, 32));
};

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

/**
 * Encripta un valor usando Web Crypto API (compatible con Edge Runtime)
 */
const encrypt = async (value: string): Promise<string> => {
  const key = await crypto.subtle.importKey(
    "raw",
    getSecret() as BufferSource, // <--- CAST ADDED HERE
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(value);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded as BufferSource, // <--- CAST ADDED HERE
  );

  // Combinar IV + ciphertext y convertir a base64
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);

  // Convertir a base64 URL-safe
  return btoa(String.fromCharCode(...combined))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
};

/**
 * Desencripta un valor usando Web Crypto API
 */
const decrypt = async (encryptedValue: string): Promise<string | null> => {
  try {
    // Convertir de base64 URL-safe a bytes
    const base64 = encryptedValue.replace(/-/g, "+").replace(/_/g, "/");

    const combined = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

    // Extraer IV y ciphertext
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);

    const key = await crypto.subtle.importKey(
      "raw",
      getSecret() as BufferSource, // <--- CAST ADDED HERE
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext as BufferSource, // <--- CAST ADDED HERE
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
};

/**
 * Verifica si el token está próximo a expirar (dentro de los próximos 5 minutos)
 */
const isTokenExpiringSoon = (expiresAt: number): boolean => {
  const now = Math.floor(Date.now() / 1000);
  const bufferTime = 5 * 60; // 5 minutos
  return expiresAt - now < bufferTime;
};

/**
 * Refresca el access token usando el refresh token
 */
const refreshAccessToken = async (
  refreshToken: string,
  baseUrl: string,
): Promise<TokenResponse | null> => {
  try {
    const response = await fetch(`${baseUrl}/auth/refresh_token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at,
    };
  } catch (error) {
    console.error("Error refreshing token:", error);
    return null;
  }
};

/**
 * Actualiza las cookies encriptadas con los nuevos tokens
 */
const updateTokenCookies = async (tokens: TokenResponse) => {
  const cookieStore = await cookies();

  const now = Math.floor(Date.now() / 1000);
  const maxAge = tokens.expires_at - now;

  const encryptedAccess = await encrypt(tokens.access_token);
  const encryptedRefresh = await encrypt(tokens.refresh_token);
  const encryptedExpires = await encrypt(tokens.expires_at.toString());

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };

  cookieStore.set(COOKIE_NAMES.ACCESS, encryptedAccess, {
    ...cookieOptions,
    maxAge: maxAge > 0 ? maxAge : 0,
  });

  cookieStore.set(COOKIE_NAMES.REFRESH, encryptedRefresh, {
    ...cookieOptions,
    maxAge: 30 * 24 * 60 * 60, // 30 días
  });

  cookieStore.set(COOKIE_NAMES.EXPIRES, encryptedExpires, {
    ...cookieOptions,
    maxAge: maxAge > 0 ? maxAge : 0,
  });
};

/**
 * Obtiene el token actual, refrescándolo si es necesario
 */
const getValidToken = async (baseUrl: string): Promise<string | undefined> => {
  const cookieStore = await cookies();

  const encryptedAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encryptedRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;
  const encryptedExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;

  if (!encryptedAccess || !encryptedExpires) {
    return undefined;
  }

  let accessToken = await decrypt(encryptedAccess);
  const expiresAtStr = await decrypt(encryptedExpires);

  if (!accessToken || !expiresAtStr) {
    return undefined;
  }

  const expiresAt = parseInt(expiresAtStr, 10);

  // Verificar si el token está próximo a expirar
  if (isTokenExpiringSoon(expiresAt)) {
    if (!encryptedRefresh) {
      return undefined;
    }

    const refreshToken = await decrypt(encryptedRefresh);
    if (!refreshToken) {
      return undefined;
    }

    // Intentar refrescar el token
    const newTokens = await refreshAccessToken(refreshToken, baseUrl);
    if (newTokens) {
      await updateTokenCookies(newTokens);
      accessToken = newTokens.access_token;
    } else {
      // Si falla el refresh, limpiar cookies
      cookieStore.delete(COOKIE_NAMES.ACCESS);
      cookieStore.delete(COOKIE_NAMES.REFRESH);
      cookieStore.delete(COOKIE_NAMES.EXPIRES);
      return undefined;
    }
  }

  return accessToken;
};

/**
 * Determina el ambiente base URL
 */
const getBaseUrl = (): string => {
  return process.env.NODE_ENV === "development"
    ? Local
    : Environment(process.env.NEXT_PUBLIC_ENV || "staging");
};

/**
 * Crea una instancia del API client
 * @param mode - "public" para endpoints sin autenticación, "private" para endpoints protegidos
 */
const createApi = async (mode: "public" | "private" = "public") => {
  const baseUrl = getBaseUrl();

  if (mode === "public") {
    // Cliente público sin autenticación
    return new Client(baseUrl, {});
  }

  // Cliente privado con autenticación y refresh automático
  const token = await getValidToken(baseUrl);
  return new Client(baseUrl, {
    auth: token,
  });
};

/**
 * Guarda los tokens en cookies encriptadas después de login o signup
 */
const saveTokens = async (tokens: {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}) => {
  await updateTokenCookies(tokens);
};

/**
 * Limpia los tokens de las cookies
 */
const clearTokens = async () => {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAMES.ACCESS);
  cookieStore.delete(COOKIE_NAMES.REFRESH);
  cookieStore.delete(COOKIE_NAMES.EXPIRES);
};

/**
 * Obtiene el access token y el refresh token actuales sin refrescar
 */
const getCurrentTokens = async (): Promise<
  { accessToken: string; refreshToken: string } | undefined
> => {
  const cookieStore = await cookies();

  // 1. Obtener valores encriptados de las cookies
  const encryptedAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encryptedRefresh = cookieStore.get(COOKIE_NAMES.REFRESH)?.value;

  // 2. Si falta alguna de las dos, no retornamos nada
  if (!encryptedAccess || !encryptedRefresh) {
    return undefined;
  }

  // 3. Desencriptar ambos valores
  const [accessToken, refreshToken] = await Promise.all([
    decrypt(encryptedAccess),
    decrypt(encryptedRefresh),
  ]);

  // 4. Verificar integridad
  if (!accessToken || !refreshToken) {
    return undefined;
  }

  return { accessToken, refreshToken };
};

/**
 * Verifica si hay un token válido sin hacer refresh
 */
const isAuthenticated = async (): Promise<boolean> => {
  const cookieStore = await cookies();
  const encryptedAccess = cookieStore.get(COOKIE_NAMES.ACCESS)?.value;
  const encryptedExpires = cookieStore.get(COOKIE_NAMES.EXPIRES)?.value;

  if (!encryptedAccess || !encryptedExpires) {
    return false;
  }

  const expiresAtStr = await decrypt(encryptedExpires);
  if (!expiresAtStr) return false;

  const expiresAt = parseInt(expiresAtStr, 10);
  const now = Math.floor(Date.now() / 1000);

  return expiresAt > now;
};

export {
  createApi,
  saveTokens,
  clearTokens,
  getCurrentTokens,
  isAuthenticated,
};
