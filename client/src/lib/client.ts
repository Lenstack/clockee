import { PUBLIC_ROUTES } from "@/constants/routes";
import Client, { dto, Local } from "@/generated/client";
import { redirect } from "next/navigation";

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

  private async provideAuth(): Promise<string> {
    const token = await this.getOrRefreshAccessToken();
    if (!token) {
      if (this.context === "server") {
        redirect(PUBLIC_ROUTES.SIGN_IN);
      }
      throw new Error("Authentication required");
    }
    return token;
  }

  /**
   * ✅ SOLUCIÓN TOKEN ROTATION:
   * 1. Intentar usar el token actual
   * 2. Si expiró Y podemos escribir cookies -> refrescar
   * 3. Si expiró Y NO podemos escribir -> fallar (redirigir)
   * 4. CRÍTICO: Solo UN refresh por vez usando timestamp de cookies
   */
  private async getOrRefreshAccessToken(): Promise<string | null> {
    // 1. Siempre cargar desde cookies (source of truth)
    await GlobalTokenStore.syncFromCookies(this.context);

    // 2. Si no hay Refresh Token, no hay sesión
    if (!GlobalTokenStore.refreshToken) {
      return null;
    }

    // 3. Si el Access Token aún es válido, usarlo
    if (!GlobalTokenStore.isExpired() && GlobalTokenStore.accessToken) {
      return GlobalTokenStore.accessToken;
    }

    // 4. ✅ Server Components NO pueden refrescar (redirigir)
    if (this.context === "server") {
      console.warn(
        "Token expired in Server Component - redirecting to Sign In",
      );
      return null;
    }

    // 5. ✅ CLAVE: Verificar si otro proceso ya está refrescando
    //    usando el timestamp de "refreshing" en cookies
    const isRefreshing = await RefreshLock.isLocked(this.context);

    if (isRefreshing) {
      // Esperar a que termine el otro proceso (máximo 5 segundos)
      console.log("⏳ Another process is refreshing token, waiting...");
      await RefreshLock.waitForUnlock(this.context);

      // Recargar desde cookies después de esperar
      await GlobalTokenStore.syncFromCookies(this.context);

      if (!GlobalTokenStore.isExpired() && GlobalTokenStore.accessToken) {
        console.log("✅ Token refreshed by another process");
        return GlobalTokenStore.accessToken;
      } else {
        console.error("❌ Token refresh by another process failed");
        return null;
      }
    }

    // 6. Este proceso será el que refresque
    return await this.performTokenRefresh();
  }

  /**
   * ✅ Realiza el refresh con lock para evitar race conditions
   */
  private async performTokenRefresh(): Promise<string | null> {
    try {
      // Adquirir lock (marcar que estamos refrescando)
      await RefreshLock.lock(this.context);

      // Double-check: verificar de nuevo por si acaso
      await GlobalTokenStore.syncFromCookies(this.context);

      if (!GlobalTokenStore.isExpired() && GlobalTokenStore.accessToken) {
        await RefreshLock.unlock(this.context);
        return GlobalTokenStore.accessToken;
      }

      console.log("🔄 Refreshing token...");

      const res = await this.pbClient.authentication.RefreshToken({
        refresh_token: GlobalTokenStore.refreshToken!,
      });

      const accessToken = (res as any).access_token;
      const refreshToken = (res as any).refresh_token;
      const expiresAt = (res as any).expires_at;

      if (!accessToken) {
        throw new Error("Refresh failed: No access token");
      }

      console.log("✅ Token refreshed successfully");

      // Actualizar memoria Y cookies atómicamente
      await GlobalTokenStore.syncToCookies(
        accessToken,
        refreshToken,
        expiresAt,
        this.context,
      );

      // Liberar lock
      await RefreshLock.unlock(this.context);

      return accessToken;
    } catch (error: any) {
      console.error("❌ Token refresh failed:", error.message || error);

      // Limpiar y liberar lock
      await RefreshLock.unlock(this.context);

      if (
        this.context === "action" ||
        this.context === "route" ||
        this.context === "middleware"
      ) {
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

  async isAuthenticated(): Promise<boolean> {
    const token = await this.getOrRefreshAccessToken();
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
   ✅ Lock distribuido usando cookies como IPC
========================= */
class RefreshLock {
  private static LOCK_KEY = "ckl"; // Cookie Lock
  private static LOCK_DURATION = 5000; // 5 segundos
  private static POLL_INTERVAL = 100; // 100ms

  /**
   * Verificar si hay un lock activo
   */
  static async isLocked(context: ApiContext): Promise<boolean> {
    if (context === "client" || context === "server") {
      return false; // Estos contextos no pueden usar locks
    }

    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      const lockValue = c.get(this.LOCK_KEY)?.value;

      if (!lockValue) return false;

      const lockTime = parseInt(lockValue, 10);
      const now = Date.now();

      // Si el lock expiró, considerarlo como no bloqueado
      if (now - lockTime > this.LOCK_DURATION) {
        return false;
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Adquirir lock
   */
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
        maxAge: Math.ceil(this.LOCK_DURATION / 1000), // Segundos
      });
    } catch (error) {
      console.warn("Could not acquire refresh lock:", error);
    }
  }

  /**
   * Liberar lock
   */
  static async unlock(context: ApiContext): Promise<void> {
    if (context === "client" || context === "server") {
      return;
    }

    try {
      const { cookies } = await import("next/headers");
      const c = await cookies();
      c.delete(this.LOCK_KEY);
    } catch (error) {
      console.warn("Could not release refresh lock:", error);
    }
  }

  /**
   * Esperar a que se libere el lock
   */
  static async waitForUnlock(context: ApiContext): Promise<void> {
    const maxWait = this.LOCK_DURATION;
    const startTime = Date.now();

    while (await this.isLocked(context)) {
      if (Date.now() - startTime > maxWait) {
        console.warn("Lock wait timeout - proceeding anyway");
        break;
      }

      // Esperar un poco antes de volver a verificar
      await new Promise((resolve) => setTimeout(resolve, this.POLL_INTERVAL));
    }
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
  private static _lastSync: number = 0;
  private static readonly SYNC_THRESHOLD = 500; // Reducido a 500ms para mejor reactividad

  static async syncFromCookies(context: ApiContext): Promise<void> {
    const now = Date.now();

    // ✅ Para token refresh, SIEMPRE recargar (ignorar throttle)
    // El throttle solo aplica para operaciones normales
    const t = await CookieManager.load(context);

    this._accessToken = t.a;
    this._refreshToken = t.r;
    this._expiresAt = t.e;
    this._lastSync = now;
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
    this._lastSync = Date.now();

    const saved = await CookieManager.set(
      accessToken,
      refreshToken,
      expiresAt,
      context,
    );

    if (!saved) {
      console.warn(
        "Tokens updated in memory but could not persist to cookies.",
      );
    }
  }

  static async clear(context: ApiContext): Promise<void> {
    this._accessToken = undefined;
    this._refreshToken = undefined;
    this._expiresAt = undefined;
    this._lastSync = 0;
    await CookieManager.clear(context);
  }

  static clearMemoryOnly(): void {
    this._accessToken = undefined;
    this._refreshToken = undefined;
    this._expiresAt = undefined;
    this._lastSync = 0;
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
    return Date.now() / 1000 >= this._expiresAt - 30;
  }
}

export default Api;
