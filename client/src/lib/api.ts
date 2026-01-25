import { cookies } from "next/headers";
// Assuming the generated client structure based on your snippet
import Client, { Environment, Local } from "@/generated/client";

// --- 1. Configuration & Constants ---
const CONFIG = {
  encryption: {
    // ⚠️ IMPORTANT: Store this in process.env.APP_SECRET in production.
    // It must be at least 32 chars for security.
    secret:
      process.env.APP_SECRET ||
      "default-secret-key-change-this-immediately-in-env",
    algorithm: "AES-GCM",
    ivLength: 12,
  },
  cookies: {
    accessToken: { name: "cka", maxAge: 600 }, // 10 mins
    refreshToken: { name: "ckr", maxAge: 1209600 }, // 14 days
    expiresAt: { name: "cke", maxAge: 600 },
  },
  env: process.env.NEXT_PUBLIC_ENV || "staging",
} as const;

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

// --- 2. Crypto Singleton (Fixes the random key bug) ---
class CryptoService {
  private static async getKey(): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      encoder.encode(CONFIG.encryption.secret),
      { name: "PBKDF2" },
      false,
      ["deriveKey"],
    );

    // Derive a symmetric key from the string secret
    return crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: encoder.encode("salt-constant-or-env"), // Salt should ideally be random/stored, but fixed for stateless simplicity here
        iterations: 100000,
        hash: "SHA-256",
      },
      keyMaterial,
      { name: CONFIG.encryption.algorithm, length: 256 },
      true,
      ["encrypt", "decrypt"],
    );
  }

  static async encrypt(text: string): Promise<string> {
    try {
      const key = await this.getKey();
      const iv = crypto.getRandomValues(
        new Uint8Array(CONFIG.encryption.ivLength),
      );
      const encoded = new TextEncoder().encode(text);

      const encrypted = await crypto.subtle.encrypt(
        { name: CONFIG.encryption.algorithm, iv },
        key,
        encoded,
      );

      // Combine IV + Encrypted Data
      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(encrypted), iv.length);

      return Buffer.from(combined).toString("base64url");
    } catch (error) {
      console.error("Encryption failed", error);
      throw new Error("Failed to encrypt token");
    }
  }

  static async decrypt(cipherText: string): Promise<string | null> {
    try {
      const key = await this.getKey();
      const combined = new Uint8Array(Buffer.from(cipherText, "base64url"));

      const iv = combined.slice(0, CONFIG.encryption.ivLength);
      const data = combined.slice(CONFIG.encryption.ivLength);

      const decrypted = await crypto.subtle.decrypt(
        { name: CONFIG.encryption.algorithm, iv },
        key,
        data,
      );

      return new TextDecoder().decode(decrypted);
    } catch (error) {
      // Return null silently on decryption failure (invalid token/tampering)
      return null;
    }
  }
}

// --- 3. Repository Pattern for Cookie Management ---
class TokenRepository {
  static async save(tokens: AuthTokens): Promise<void> {
    const cookieStore = await cookies();

    // Parallel encryption
    const [accessEncrypted, refreshEncrypted] = await Promise.all([
      CryptoService.encrypt(tokens.access_token),
      CryptoService.encrypt(tokens.refresh_token),
    ]);

    cookieStore.set(CONFIG.cookies.accessToken.name, accessEncrypted, {
      maxAge: CONFIG.cookies.accessToken.maxAge,
      httpOnly: true,
      secure: true,
    });
    cookieStore.set(CONFIG.cookies.refreshToken.name, refreshEncrypted, {
      maxAge: CONFIG.cookies.refreshToken.maxAge,
      httpOnly: true,
      secure: true,
    });
    cookieStore.set(
      CONFIG.cookies.expiresAt.name,
      tokens.expires_at.toString(),
      {
        maxAge: CONFIG.cookies.expiresAt.maxAge,
        httpOnly: true,
        secure: true,
      },
    );
  }

  static async get(): Promise<AuthTokens | null> {
    const cookieStore = await cookies();
    const accessStr = cookieStore.get(CONFIG.cookies.accessToken.name)?.value;
    const refreshStr = cookieStore.get(CONFIG.cookies.refreshToken.name)?.value;
    const expiresStr = cookieStore.get(CONFIG.cookies.expiresAt.name)?.value;

    if (!accessStr || !refreshStr || !expiresStr) return null;

    const [accessToken, refreshToken] = await Promise.all([
      CryptoService.decrypt(accessStr),
      CryptoService.decrypt(refreshStr),
    ]);

    if (!accessToken || !refreshToken) return null;

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: parseInt(expiresStr, 10),
    };
  }

  static async clear(): Promise<void> {
    const cookieStore = await cookies();
    Object.values(CONFIG.cookies).forEach((cookie) => {
      cookieStore.delete(cookie.name);
    });
  }

  static async isValid(): Promise<boolean> {
    const tokens = await this.get();
    if (!tokens) return false;
    return tokens.expires_at > Date.now();
  }
}

// --- 4. Factory Pattern for API Client ---
class ApiClientFactory {
  private static getBaseUrl(): string {
    return process.env.NODE_ENV === "development"
      ? Local
      : Environment(CONFIG.env);
  }

  static async create(mode: "public" | "private" = "public"): Promise<Client> {
    const baseUrl = this.getBaseUrl();

    // Strategy for Public Client
    if (mode === "public") {
      return new Client(baseUrl, {});
    }

    // Strategy for Private Client
    const tokens = await TokenRepository.get();

    // If private but no tokens, you might want to throw or return a guest client
    // Here we inject the Bearer token
    return new Client(baseUrl, {
      auth: tokens ? `Bearer ${tokens.access_token}` : "",
    });
  }
}

// --- 5. Public API Facade ---
// Exporting functions that wrap the classes for easier consumption in React components
export const createApi = ApiClientFactory.create.bind(ApiClientFactory);
export const saveTokens = TokenRepository.save.bind(TokenRepository);
export const getTokens = TokenRepository.get.bind(TokenRepository);
export const deleteTokens = TokenRepository.clear.bind(TokenRepository);
export const isAuthenticated = TokenRepository.isValid.bind(TokenRepository);
