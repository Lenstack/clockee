import Client, { dto, Local } from "@/generated/client";

/* =========================
   TYPES
========================= */
type ApiResponse<T = any> = {
  code: number;
  message?: string;
  data?: T;
};

type ApiContext = "middleware" | "server" | "client" | "edge";

export function createApi(context: ApiContext = "server") {
  return new Api(context);
}

/* =========================
   API ROOT
========================= */
class Api {
  private pbClient: Client;
  private pvClient: Client;
  private tokens: TokenStore;
  private context: ApiContext;

  constructor(context: ApiContext) {
    this.context = context;
    this.tokens = new TokenStore(context);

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
   * ✅ Las cookies son la única fuente de verdad
   * Solo carga cuando el contexto lo permite
   */
  private async getOrRefreshAccessToken(): Promise<string | null> {
    // 1. Intentar cargar desde cookies (solo si el contexto lo permite)
    const loaded = await this.tokens.loadFromCookies();

    // 2. Si no se pudieron cargar las cookies, retornar null
    if (!loaded) {
      return null;
    }

    // 3. Si no hay Refresh Token, no hay sesión
    if (!this.tokens.refreshToken) {
      return null;
    }

    // 4. Si el Access Token aún es válido, usarlo
    if (!this.tokens.isExpired() && this.tokens.accessToken) {
      return this.tokens.accessToken;
    }

    // 5. Si expiró, refrescar con lock global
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

        // Persistir en cookies
        const saved = await this.tokens.set(
          accessToken,
          refreshToken,
          expiresAt,
        );

        if (!saved) {
          console.warn(
            "Could not save tokens to cookies, session may be lost on refresh",
          );
        }

        return accessToken;
      } catch (error) {
        console.error("Token refresh failed:", error);
        await this.tokens.clear();
        return null;
      }
    });
  }

  /* =========================
     AUTH PUBLIC METHODS
  ========================= */

  /**
   * ✅ Usado en Middleware - aquí SÍ hay acceso completo a cookies
   */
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
   ✅ Adaptado para diferentes contextos
========================= */
class CookieManager {
  static A = "cka";
  static R = "ckr";
  static E = "cke";

  /**
   * ✅ Detecta si estamos en un contexto donde se pueden escribir cookies
   */
  private static canWriteCookies(context: ApiContext): boolean {
    // Solo middleware y server actions pueden escribir cookies de forma segura
    return context === "middleware" || context === "server";
  }

  /**
   * ✅ Detecta si estamos en un contexto donde se pueden leer cookies
   */
  private static canReadCookies(context: ApiContext): boolean {
    // Client components NO pueden leer cookies del servidor
    return context !== "client";
  }

  static async set(
    a: string,
    r?: string,
    e?: number,
    context: ApiContext = "server",
  ): Promise<boolean> {
    if (!this.canWriteCookies(context)) {
      console.warn(`Cannot write cookies in context: ${context}`);
      return false;
    }

    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
      };

      c.set(this.A, await CryptoUtils.encrypt(a), {
        ...options,
        maxAge: 60 * 60, // 1 hora
      });

      if (r) {
        c.set(this.R, await CryptoUtils.encrypt(r), {
          ...options,
          maxAge: 60 * 60 * 24 * 14, // 14 días
        });
      }

      if (e) {
        c.set(this.E, e.toString(), options);
      }

      return true;
    } catch (error) {
      console.error("Failed to set cookies:", error);
      return false;
    }
  }

  static async load(
    context: ApiContext = "server",
  ): Promise<{ a?: string; r?: string; e?: number }> {
    if (!this.canReadCookies(context)) {
      console.warn(`Cannot read cookies in context: ${context}`);
      return { a: undefined, r: undefined, e: undefined };
    }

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

  static async clear(context: ApiContext = "server"): Promise<boolean> {
    if (!this.canWriteCookies(context)) {
      console.warn(`Cannot clear cookies in context: ${context}`);
      return false;
    }

    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      c.delete(this.A);
      c.delete(this.R);
      c.delete(this.E);
      return true;
    } catch (error) {
      console.error("Could not clear cookies:", error);
      return false;
    }
  }
}

/* =========================
   TOKEN STORE
   ✅ Contexto-aware
========================= */
class TokenStore {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  private context: ApiContext;

  constructor(context: ApiContext) {
    this.context = context;
  }

  /**
   * ✅ Siempre intenta cargar desde cookies (si el contexto lo permite)
   * Retorna true si logró cargar, false si no
   */
  async loadFromCookies(): Promise<boolean> {
    const t = await CookieManager.load(this.context);

    if (!t.a && !t.r) {
      return false;
    }

    this.accessToken = t.a;
    this.refreshToken = t.r;
    this.expiresAt = t.e;
    return true;
  }

  isExpired(): boolean {
    if (!this.accessToken || !this.expiresAt) return true;
    return Date.now() / 1000 >= this.expiresAt - 30; // 30s de margen
  }

  setInMemory(a: string, r?: string, e?: number): void {
    this.accessToken = a;
    if (r) this.refreshToken = r;
    if (e) this.expiresAt = e;
  }

  async set(a: string, r?: string, e?: number): Promise<boolean> {
    this.setInMemory(a, r, e);
    return await CookieManager.set(a, r, e, this.context);
  }

  clearInMemory(): void {
    this.accessToken = this.refreshToken = this.expiresAt = undefined;
  }

  async clear(): Promise<void> {
    this.clearInMemory();
    await CookieManager.clear(this.context);
  }
}

export default Api;
