import Client, { dto, Local } from "@/generated/client";
import { cookies } from "next/headers";

type ApiResponse<T = any> = {
  code: number;
  message?: string;
  data?: T;
};

export function createApi() {
  return new Api();
}

class Api {
  private pbClient: Client;
  private pvClient: Client;
  private tokens = new TokenStore();
  private refresher = new TokenRefresher();

  constructor() {
    this.pbClient = new Client(Local, {});
    this.pvClient = new Client(Local, {
      auth: this.provideAuth.bind(this),
    });
  }

  private async provideAuth(): Promise<string> {
    // Cargar tokens de cookies en cada llamada
    await this.tokens.load();

    if (!this.tokens.isExpired()) {
      return this.tokens.accessToken!;
    }

    if (!this.tokens.refreshToken) {
      await this.tokens.clear();
      throw new Error("Unauthenticated: no refresh token available");
    }

    try {
      await this.refresher.refresh(async () => {
        const res = await this.pbClient.authentication.RefreshToken({
          refresh_token: this.tokens.refreshToken!,
        });

        const accessToken = (res as any).access_token as string | undefined;
        const refreshToken = (res as any).refresh_token as string | undefined;
        const expiresAt = (res as any).expires_at as number | undefined;

        if (!accessToken) {
          throw new Error("Refresh failed: no access_token returned");
        }

        await this.tokens.set(accessToken, refreshToken, expiresAt);
      });
    } catch (err) {
      await this.tokens.clear();
      throw err;
    }

    if (!this.tokens.accessToken) {
      throw new Error("Unauthenticated after refresh");
    }

    return this.tokens.accessToken;
  }

  async signIn(
    request: dto.SignInRequest,
  ): Promise<ApiResponse<dto.SignInResponse>> {
    try {
      const res = await this.pbClient.authentication.SignIn(request);

      await this.tokens.set(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
      );

      return {
        code: 200,
        message: "sign in has been successful",
        data: res,
      };
    } catch (err) {
      return {
        code: 400,
        message: "sign in failed",
      };
    }
  }

  async signOut(): Promise<ApiResponse<void>> {
    try {
      await this.tokens.load();

      await this.pvClient.authentication.SignOut({
        access_token: this.tokens.accessToken ?? "",
        refresh_token: this.tokens.refreshToken ?? "",
      });

      await this.tokens.clear();

      return {
        code: 200,
        message: "sign out has been successful",
      };
    } catch {
      return {
        code: 400,
        message: "sign out failed",
      };
    }
  }

  async magicLinkVerify(
    request: dto.MagicLinkVerifyRequest,
  ): Promise<ApiResponse<void>> {
    try {
      const res = await this.pbClient.authentication.MagicLinkVerify(request);

      await this.tokens.set(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
      );

      return {
        code: 200,
        message: "magic link verification has been successful",
      };
    } catch {
      return {
        code: 400,
        message: "magic link verification failed",
      };
    }
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ): Promise<ApiResponse<void>> {
    try {
      const res = await this.pbClient.authentication.SignInSocialCallback(
        provider,
        request,
      );

      await this.tokens.set(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
      );

      return {
        code: 200,
        message: "social sign in has been successful",
      };
    } catch {
      return {
        code: 400,
        message: "social sign in failed",
      };
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokens.load();
      return Boolean(this.tokens.refreshToken);
    } catch {
      return false;
    }
  }

  get agents() {
    return this.pvClient.agents;
  }
  get authentication() {
    return this.pvClient.authentication;
  }
  get integrations() {
    return this.pvClient.integrations;
  }
  get invoicing() {
    return this.pvClient.invoicing;
  }
  get messaging() {
    return this.pvClient.messaging;
  }
  get notifications() {
    return this.pvClient.notifications;
  }
  get payments() {
    return this.pvClient.payments;
  }
  get reviews() {
    return this.pvClient.reviews;
  }
  get scheduling() {
    return this.pvClient.scheduling;
  }
  get subscriptions() {
    return this.pvClient.subscriptions;
  }
  get usage() {
    return this.pvClient.usage;
  }
}

/* ---------------------------
   TokenRefresher (single-flight)
   --------------------------- */
class TokenRefresher {
  private refreshPromise: Promise<void> | null = null;

  async refresh(fn: () => Promise<void>) {
    if (!this.refreshPromise) {
      this.refreshPromise = (async () => {
        try {
          await fn();
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    return this.refreshPromise;
  }
}

/* ---------------------------
   Crypto Utils (Edge-compatible)
   --------------------------- */
class CryptoUtils {
  private static async getKey(): Promise<CryptoKey> {
    const secret = process.env.COOKIE_SECRET;
    if (!secret) {
      throw new Error("COOKIE_SECRET environment variable is required");
    }

    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret.padEnd(32, "0").slice(0, 32));

    return crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }

  static async encrypt(plaintext: string): Promise<string> {
    const key = await this.getKey();
    const encoder = new TextEncoder();
    const data = encoder.encode(plaintext);

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );

    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(encrypted), iv.length);

    return this.arrayBufferToBase64(combined);
  }

  static async decrypt(ciphertext: string): Promise<string> {
    const key = await this.getKey();
    const combined = this.base64ToArrayBuffer(ciphertext);

    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );

    const decoder = new TextDecoder();
    return decoder.decode(decrypted);
  }

  private static arrayBufferToBase64(buffer: Uint8Array): string {
    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private static base64ToArrayBuffer(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
}

/* ---------------------------
   Cookie Manager (Next.js cookies)
   --------------------------- */
class CookieManager {
  private static readonly ACCESS_TOKEN_COOKIE = "__Host-access_token";
  private static readonly REFRESH_TOKEN_COOKIE = "__Host-refresh_token";
  private static readonly EXPIRES_AT_COOKIE = "__Host-expires_at";

  static async setCookies(
    accessToken: string,
    refreshToken?: string,
    expiresAt?: number,
  ): Promise<void> {
    const cookieStore = await cookies();
    const encryptedAccess = await CryptoUtils.encrypt(accessToken);

    cookieStore.set(this.ACCESS_TOKEN_COOKIE, encryptedAccess, {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      maxAge: 3600, // 1 hora
    });

    if (refreshToken) {
      const encryptedRefresh = await CryptoUtils.encrypt(refreshToken);
      cookieStore.set(this.REFRESH_TOKEN_COOKIE, encryptedRefresh, {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/",
        maxAge: 604800, // 7 días
      });
    }

    if (expiresAt) {
      cookieStore.set(this.EXPIRES_AT_COOKIE, expiresAt.toString(), {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/",
        maxAge: 3600,
      });
    }
  }

  static async getAccessToken(): Promise<string | undefined> {
    const cookieStore = await cookies();
    const encrypted = cookieStore.get(this.ACCESS_TOKEN_COOKIE)?.value;
    if (!encrypted) return undefined;

    try {
      return await CryptoUtils.decrypt(encrypted);
    } catch {
      return undefined;
    }
  }

  static async getRefreshToken(): Promise<string | undefined> {
    const cookieStore = await cookies();
    const encrypted = cookieStore.get(this.REFRESH_TOKEN_COOKIE)?.value;
    if (!encrypted) return undefined;

    try {
      return await CryptoUtils.decrypt(encrypted);
    } catch {
      return undefined;
    }
  }

  static async getExpiresAt(): Promise<number | undefined> {
    const cookieStore = await cookies();
    const value = cookieStore.get(this.EXPIRES_AT_COOKIE)?.value;
    return value ? parseInt(value, 10) : undefined;
  }

  static async clearCookies(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(this.ACCESS_TOKEN_COOKIE);
    cookieStore.delete(this.REFRESH_TOKEN_COOKIE);
    cookieStore.delete(this.EXPIRES_AT_COOKIE);
  }
}

/* ---------------------------
   TokenStore
   --------------------------- */
class TokenStore {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  private loaded = false;

  async load(): Promise<void> {
    if (this.loaded) return;

    this.accessToken = await CookieManager.getAccessToken();
    this.refreshToken = await CookieManager.getRefreshToken();
    this.expiresAt = await CookieManager.getExpiresAt();
    this.loaded = true;
  }

  isExpired(): boolean {
    if (!this.accessToken) return true;
    if (!this.refreshToken) return true;
    if (!this.expiresAt) return true;
    return Math.floor(Date.now() / 1000) >= this.expiresAt - 30;
  }

  async set(
    accessToken: string,
    refreshToken?: string,
    expiresAt?: number,
  ): Promise<void> {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken ?? this.refreshToken;
    this.expiresAt = expiresAt;
    this.loaded = true;

    await CookieManager.setCookies(accessToken, refreshToken, expiresAt);
  }

  async clear(): Promise<void> {
    this.accessToken = undefined;
    this.refreshToken = undefined;
    this.expiresAt = undefined;
    this.loaded = false;

    await CookieManager.clearCookies();
  }
}
