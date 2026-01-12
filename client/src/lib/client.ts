import Client, { dto, Local } from "@/generated/client";

/* =========================
   TYPES
========================= */
type ApiResponse<T = any> = {
  code: number;
  message?: string;
  data?: T;
};

export function createApi() {
  return new Api();
}

/* =========================
   API ROOT
========================= */
class Api {
  private pbClient: Client;
  private pvClient: Client;
  private tokens = new TokenStore();

  constructor() {
    this.pbClient = new Client(Local, {});
    this.pvClient = new Client(Local, {
      auth: this.provideAuth.bind(this),
    });
  }

  private async provideAuth(): Promise<string> {
    const token = await this.getOrRefreshAccessToken();
    if (!token) throw new Error("Authentication required");
    return token;
  }

  /**
   * ✅ SOLUCIÓN: Siempre intentar cargar desde cookies primero
   */
  private async getOrRefreshAccessToken(): Promise<string | null> {
    // 1. SIEMPRE cargar desde cookies (cada instancia es nueva en el servidor)
    await this.tokens.loadFromCookies();

    // 2. Si no hay Refresh Token, no hay sesión
    if (!this.tokens.refreshToken) {
      return null;
    }

    // 3. Si el Access Token aún es válido, usarlo
    if (!this.tokens.isExpired() && this.tokens.accessToken) {
      return this.tokens.accessToken;
    }

    // 4. Si expiró, refrescar con lock global
    return await TokenRefresher.execute(async () => {
      // DOBLE CHEQUEO: Recargar desde cookies por si otra request ya refrescó
      await this.tokens.loadFromCookies();

      if (!this.tokens.isExpired() && this.tokens.accessToken) {
        return this.tokens.accessToken;
      }

      try {
        const res = await this.pbClient.authentication.RefreshToken({
          refresh_token: this.tokens.refreshToken!,
        });

        const accessToken = (res as any).access_token;
        const refreshToken = (res as any).refresh_token;
        const expiresAt = (res as any).expires_at;

        if (!accessToken) throw new Error("Refresh failed: No access token");

        // Persistir en cookies (con fallback a memoria)
        await this.tokens
          .set(accessToken, refreshToken, expiresAt)
          .catch((error) => {
            console.warn("Could not save to cookies, using memory:", error);
            this.tokens.setInMemory(accessToken, refreshToken, expiresAt);
          });

        return accessToken;
      } catch (error) {
        console.error("Critical Refresh Error (Rotation):", error);
        await this.tokens.clear().catch(() => this.tokens.clearInMemory());
        return null;
      }
    });
  }

  /* =========================
     AUTH PUBLIC METHODS
  ========================= */

  async isAuthenticated(): Promise<boolean> {
    const token = await this.getOrRefreshAccessToken();
    return !!token;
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
      return { code: 200, message: "Sign in successful", data: res };
    } catch (error) {
      console.error("Sign in error:", error);
      return { code: 401, message: "Unauthorized" };
    }
  }

  async signOut(): Promise<ApiResponse<void>> {
    try {
      await this.tokens.loadFromCookies();
      if (this.tokens.accessToken) {
        await this.pvClient.authentication.SignOut({
          access_token: this.tokens.accessToken,
          refresh_token: this.tokens.refreshToken ?? "",
        });
      }
    } catch (error) {
      console.error("Sign out error:", error);
    } finally {
      await this.tokens.clear();
    }
    return { code: 200, message: "Signed out" };
  }

  async signInSocial(
    request: dto.SignInSocialRequest,
  ): Promise<ApiResponse<dto.SignInSocialResponse>> {
    try {
      const response = await this.pbClient.authentication.SignInSocial(request);
      return { code: 200, data: response };
    } catch {
      return { code: 400 };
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
      return { code: 200 };
    } catch {
      return { code: 400 };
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
      return { code: 200 };
    } catch {
      return { code: 400 };
    }
  }

  /* =========================
     PRIVATE API PROXIES
  ========================= */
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

/* =========================
   TOKEN REFRESHER (Global Lock)
========================= */
class TokenRefresher {
  private static inflight: Promise<any> | null = null;

  static async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.inflight) return this.inflight;

    this.inflight = fn().finally(() => {
      this.inflight = null;
    });

    return this.inflight;
  }
}

/* =========================
   CRYPTO UTILS (Edge Compatible)
========================= */
class CryptoUtils {
  private static async key(): Promise<CryptoKey> {
    const secret =
      process.env.COOKIE_SECRET || "default_secret_32_chars_long_minimum";
    const data = new TextEncoder().encode(secret.padEnd(32, "0").slice(0, 32));
    return crypto.subtle.importKey("raw", data, "AES-GCM", false, [
      "encrypt",
      "decrypt",
    ]);
  }

  static async encrypt(value: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await this.key();
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(value),
    );
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);
    return btoa(String.fromCharCode(...combined));
  }

  static async decrypt(value: string): Promise<string> {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const iv = bytes.subarray(0, 12);
    const data = bytes.subarray(12);
    const key = await this.key();
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );
    return new TextDecoder().decode(decrypted);
  }
}

/* =========================
   COOKIE MANAGER
========================= */
class CookieManager {
  static A = "cka";
  static R = "ckr";
  static E = "cke";

  static async set(a: string, r?: string, e?: number) {
    const { cookies } = await import("next/headers");
    const c = await cookies();
    const options = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const, // ✅ Cambiar de "strict" a "lax" para mejor compatibilidad
      path: "/",
    };

    c.set(this.A, await CryptoUtils.encrypt(a), {
      ...options,
      maxAge: 60 * 60, // 1 hora
    });
    if (r)
      c.set(this.R, await CryptoUtils.encrypt(r), {
        ...options,
        maxAge: 60 * 60 * 24 * 14, // 14 días
      });
    if (e) c.set(this.E, e.toString(), options);
  }

  static async load() {
    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      const dec = async (name: string) => {
        const val = c.get(name)?.value;
        if (!val) return undefined;
        try {
          return await CryptoUtils.decrypt(val);
        } catch (error) {
          console.warn(`Could not decrypt cookie ${name}:`, error);
          return undefined;
        }
      };

      return {
        a: await dec(this.A),
        r: await dec(this.R),
        e: c.get(this.E)?.value ? Number(c.get(this.E)!.value) : undefined,
      };
    } catch (error) {
      console.warn("Could not load cookies:", error);
      return { a: undefined, r: undefined, e: undefined };
    }
  }

  static async clear() {
    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      c.delete(this.A);
      c.delete(this.R);
      c.delete(this.E);
    } catch (error) {
      console.warn("Could not clear cookies:", error);
    }
  }
}

/* =========================
   TOKEN STORE
========================= */
class TokenStore {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;

  async loadFromCookies() {
    const t = await CookieManager.load();
    this.accessToken = t.a;
    this.refreshToken = t.r;
    this.expiresAt = t.e;
  }

  isExpired() {
    if (!this.accessToken || !this.expiresAt) return true;
    return Date.now() / 1000 >= this.expiresAt - 30; // 30s de margen
  }

  setInMemory(a: string, r?: string, e?: number) {
    this.accessToken = a;
    if (r) this.refreshToken = r;
    if (e) this.expiresAt = e;
  }

  async set(a: string, r?: string, e?: number) {
    this.setInMemory(a, r, e);
    await CookieManager.set(a, r, e);
  }

  clearInMemory() {
    this.accessToken = this.refreshToken = this.expiresAt = undefined;
  }

  async clear() {
    this.clearInMemory();
    await CookieManager.clear();
  }
}

export default Api;
