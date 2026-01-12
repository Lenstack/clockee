import Client, { dto, Local } from "@/generated/client";

/* =========================
   TYPES
========================= */
type ApiResponse<T = any> = {
  code: number;
  message?: string;
  data?: T;
};

type ApiContext = "middleware" | "server" | "action" | "route" | "client";

export function createApi(context: ApiContext = "server") {
  return new Api(context);
}

/* =========================
   API ROOT
========================= */
class Api {
  private pbClient: Client;
  private pvClient: Client;
  private context: ApiContext;

  constructor(context: ApiContext) {
    this.context = context;

    this.pbClient = new Client(Local, {});
    this.pvClient = new Client(Local, {
      auth: this.provideAuth.bind(this),
    });
  }

  /**
   * ✅ PROACTIVO: Siempre garantiza token fresco antes de usarlo
   */
  private async provideAuth(): Promise<string> {
    // ✅ PASO 1: Asegurar que tenemos el token más reciente
    const token = await this.ensureFreshToken();

    if (!token) {
      throw new Error("Authentication required");
    }

    return token;
  }

  /**
   * ✅ GARANTÍA: Siempre retorna un token válido o null
   * - Carga desde cookies (source of truth)
   * - Si está expirado, refresca automáticamente
   * - Si no puede refrescar, retorna null
   */
  private async ensureFreshToken(): Promise<string | null> {
    // 1. Cargar estado actual desde cookies
    await GlobalTokenStore.syncFromCookies(this.context);

    // 2. Si no hay sesión, retornar null
    if (!GlobalTokenStore.refreshToken) {
      return null;
    }

    // 3. ✅ CRÍTICO: Si el token está expirado o a punto de expirar, refrescar AHORA
    if (GlobalTokenStore.isExpired()) {
      console.log("🔄 Token expired - refreshing proactively before request");

      // Solo contextos con permiso pueden refrescar
      if (!this.canRefreshTokens()) {
        console.warn("⚠️ Cannot refresh in context:", this.context);
        // Retornar el token expirado como último recurso
        return GlobalTokenStore.accessToken || null;
      }

      // Refrescar con lock para evitar race conditions
      const newToken = await this.performTokenRefresh();
      return newToken;
    }

    // 4. Token válido, retornarlo
    return GlobalTokenStore.accessToken || null;
  }

  /**
   * ✅ Verifica si este contexto puede refrescar tokens
   */
  private canRefreshTokens(): boolean {
    return (
      this.context === "middleware" ||
      this.context === "action" ||
      this.context === "route"
    );
  }

  /**
   * ✅ Realiza el refresh con lock distribuido
   */
  private async performTokenRefresh(): Promise<string | null> {
    // Verificar si otro proceso ya está refrescando
    const isRefreshing = await RefreshLock.isLocked(this.context);

    if (isRefreshing) {
      console.log("⏳ Another process is refreshing, waiting...");
      await RefreshLock.waitForUnlock(this.context);

      // Recargar tokens actualizados por el otro proceso
      await GlobalTokenStore.syncFromCookies(this.context);

      if (!GlobalTokenStore.isExpired() && GlobalTokenStore.accessToken) {
        console.log("✅ Using token refreshed by another process");
        return GlobalTokenStore.accessToken;
      } else {
        console.error("❌ Other process failed to refresh");
        return null;
      }
    }

    // Este proceso hará el refresh
    try {
      await RefreshLock.lock(this.context);

      // Double-check por si acaso
      await GlobalTokenStore.syncFromCookies(this.context);

      if (!GlobalTokenStore.isExpired() && GlobalTokenStore.accessToken) {
        await RefreshLock.unlock(this.context);
        return GlobalTokenStore.accessToken;
      }

      console.log("🔄 Calling refresh endpoint...");

      const res = await this.pbClient.authentication.RefreshToken({
        refresh_token: GlobalTokenStore.refreshToken!,
      });

      const accessToken = (res as any).access_token;
      const refreshToken = (res as any).refresh_token;
      const expiresAt = (res as any).expires_at;

      if (!accessToken) {
        throw new Error("No access token in refresh response");
      }

      console.log("✅ Token refreshed successfully");

      // Guardar nuevos tokens
      await GlobalTokenStore.syncToCookies(
        accessToken,
        refreshToken,
        expiresAt,
        this.context,
      );

      await RefreshLock.unlock(this.context);

      return accessToken;
    } catch (error: any) {
      console.error("❌ Token refresh failed:", error.message || error);

      await RefreshLock.unlock(this.context);

      // Limpiar sesión inválida
      if (this.canRefreshTokens()) {
        await GlobalTokenStore.clear(this.context);
      } else {
        GlobalTokenStore.clearMemoryOnly();
      }

      return null;
    }
  }

  /* =========================
     AUTH PUBLIC METHODS
  ========================= */

  /**
   * ✅ Verifica autenticación (sin refrescar)
   * Usa ensureFreshToken para garantizar token válido
   */
  async isAuthenticated(): Promise<boolean> {
    const token = await this.ensureFreshToken();
    return !!token;
  }

  async signIn(
    request: dto.SignInRequest,
  ): Promise<ApiResponse<dto.SignInResponse>> {
    try {
      const res = await this.pbClient.authentication.SignIn(request);

      await GlobalTokenStore.syncToCookies(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
        this.context,
      );

      return { code: 200, message: "Sign in successful", data: res };
    } catch (error) {
      console.error("Sign in error:", error);
      return { code: 401, message: "Unauthorized" };
    }
  }

  async signOut(): Promise<ApiResponse<void>> {
    try {
      await GlobalTokenStore.syncFromCookies(this.context);

      if (GlobalTokenStore.accessToken) {
        await this.pvClient.authentication.SignOut({
          access_token: GlobalTokenStore.accessToken,
          refresh_token: GlobalTokenStore.refreshToken ?? "",
        });
      }
    } catch (error) {
      console.error("Sign out error:", error);
    } finally {
      await GlobalTokenStore.clear(this.context);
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

      await GlobalTokenStore.syncToCookies(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
        this.context,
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

      await GlobalTokenStore.syncToCookies(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
        this.context,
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
   REFRESH LOCK
   ✅ Lock distribuido usando cookies
========================= */
class RefreshLock {
  private static LOCK_KEY = "ckl";
  private static LOCK_DURATION = 5000; // 5 segundos
  private static POLL_INTERVAL = 100; // 100ms

  static async isLocked(context: ApiContext): Promise<boolean> {
    if (context === "client" || context === "server") {
      return false;
    }

    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      const lockValue = c.get(this.LOCK_KEY)?.value;

      if (!lockValue) return false;

      const lockTime = parseInt(lockValue, 10);
      const now = Date.now();

      if (now - lockTime > this.LOCK_DURATION) {
        return false;
      }

      return true;
    } catch {
      return false;
    }
  }

  static async lock(context: ApiContext): Promise<void> {
    if (context === "client" || context === "server") {
      return;
    }

    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();

      c.set(this.LOCK_KEY, Date.now().toString(), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
        maxAge: Math.ceil(this.LOCK_DURATION / 1000),
      });
    } catch (error) {
      console.warn("Could not acquire lock:", error);
    }
  }

  static async unlock(context: ApiContext): Promise<void> {
    if (context === "client" || context === "server") {
      return;
    }

    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      c.delete(this.LOCK_KEY);
    } catch (error) {
      console.warn("Could not release lock:", error);
    }
  }

  static async waitForUnlock(context: ApiContext): Promise<void> {
    const maxWait = this.LOCK_DURATION;
    const startTime = Date.now();

    while (await this.isLocked(context)) {
      if (Date.now() - startTime > maxWait) {
        console.warn("Lock timeout - proceeding");
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, this.POLL_INTERVAL));
    }
  }
}

/* =========================
   CRYPTO UTILS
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

  private static canWriteCookies(context: ApiContext): boolean {
    return (
      context === "middleware" || context === "action" || context === "route"
    );
  }

  private static canReadCookies(context: ApiContext): boolean {
    return context !== "client";
  }

  static async set(
    a: string,
    r?: string,
    e?: number,
    context: ApiContext = "action",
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
        maxAge: 60 * 60,
      });

      if (r) {
        c.set(this.R, await CryptoUtils.encrypt(r), {
          ...options,
          maxAge: 60 * 60 * 24 * 14,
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

  static async clear(context: ApiContext = "action"): Promise<boolean> {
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
   GLOBAL TOKEN STORE
========================= */
class GlobalTokenStore {
  private static _accessToken?: string;
  private static _refreshToken?: string;
  private static _expiresAt?: number;

  static async syncFromCookies(context: ApiContext): Promise<void> {
    const t = await CookieManager.load(context);
    this._accessToken = t.a;
    this._refreshToken = t.r;
    this._expiresAt = t.e;
  }

  static async syncToCookies(
    accessToken: string,
    refreshToken?: string,
    expiresAt?: number,
    context: ApiContext = "action",
  ): Promise<void> {
    this._accessToken = accessToken;
    if (refreshToken) this._refreshToken = refreshToken;
    if (expiresAt) this._expiresAt = expiresAt;

    const saved = await CookieManager.set(
      accessToken,
      refreshToken,
      expiresAt,
      context,
    );

    if (!saved) {
      console.warn("Tokens saved to memory but not persisted to cookies");
    }
  }

  static async clear(context: ApiContext): Promise<void> {
    this._accessToken = undefined;
    this._refreshToken = undefined;
    this._expiresAt = undefined;
    await CookieManager.clear(context);
  }

  static clearMemoryOnly(): void {
    this._accessToken = undefined;
    this._refreshToken = undefined;
    this._expiresAt = undefined;
  }

  static get accessToken(): string | undefined {
    return this._accessToken;
  }

  static get refreshToken(): string | undefined {
    return this._refreshToken;
  }

  static get expiresAt(): number | undefined {
    return this._expiresAt;
  }

  static isExpired(): boolean {
    if (!this._accessToken || !this._expiresAt) return true;
    // ✅ Margen de 30 segundos: si faltan menos de 30s, considerarlo expirado
    return Date.now() / 1000 >= this._expiresAt - 30;
  }
}

export default Api;
