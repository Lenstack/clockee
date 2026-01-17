import Client, { dto, Local } from "@/generated/client";
import { cookies } from "next/headers";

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
      auth: async () => {
        const token = await this.ensureFreshToken();

        if (!token) {
          // Si no hay token válido y estamos en un contexto que puede limpiar cookies
          // hacerlo automáticamente para forzar re-login
          if (this.canRefreshTokens()) {
            console.log("🚪 No valid token - clearing session");
            await CookieManager.clear(this.context);
          }
          throw new Error("Authentication required");
        }

        return token;
      },
    });
  }

  /**
   * ✅ GUARANTEE: Always returns valid token or null
   * - Loads from cookies (source of truth)
   * - Auto-refreshes if expired
   * - Returns null if refresh fails (caller should handle signOut)
   */
  private async ensureFreshToken(): Promise<string | null> {
    // 1. Load current state from cookies (source of truth)
    const tokens = await CookieManager.load(this.context);

    // 2. No session exists
    if (!tokens.r) {
      return null;
    }

    // 3. ✅ CRITICAL: If token expired or about to expire, refresh NOW
    const isExpired = this.isTokenExpired(tokens.e);

    if (isExpired) {
      console.log("🔄 Token expired - refreshing proactively before request");

      if (!this.canRefreshTokens()) {
        console.warn("⚠️ Cannot refresh in context:", this.context);
        // En contextos de solo lectura, si el token está expirado, retornar null
        // para forzar error de autenticación en lugar de usar token inválido
        return null;
      }

      const newToken = await this.performTokenRefresh(tokens.r);

      // Si el refresh falló, retornar null para que se maneje el signOut
      if (!newToken) {
        return null;
      }

      return newToken;
    }

    // 4. Token válido, retornarlo
    return tokens.a || null;
  }

  /**
   * ✅ Check if token is expired (60s buffer for safety)
   */
  private isTokenExpired(expiresAt?: number): boolean {
    if (!expiresAt) return true;
    // 60 second safety margin - refresh earlier to avoid edge cases
    return Date.now() / 1000 >= expiresAt - 60;
  }

  /**
   * ✅ Check if context can refresh tokens
   */
  private canRefreshTokens(): boolean {
    return (
      this.context === "middleware" ||
      this.context === "action" ||
      this.context === "route"
    );
  }

  /**
   * ✅ Perform token refresh with distributed lock
   */
  private async performTokenRefresh(
    refreshToken: string,
  ): Promise<string | null> {
    // Check if another process is already refreshing
    const isRefreshing = await RefreshLock.isLocked(this.context);

    if (isRefreshing) {
      console.log("⏳ Another process is refreshing, waiting...");
      await RefreshLock.waitForUnlock(this.context);

      // Reload tokens updated by other process
      const tokens = await CookieManager.load(this.context);

      if (!this.isTokenExpired(tokens.e) && tokens.a) {
        console.log("✅ Using token refreshed by another process");
        return tokens.a;
      } else {
        console.error("❌ Other process failed to refresh");
        return null;
      }
    }

    // This process will do the refresh
    try {
      await RefreshLock.lock(this.context);

      // Double-check in case another process just finished
      const tokens = await CookieManager.load(this.context);

      if (!this.isTokenExpired(tokens.e) && tokens.a) {
        await RefreshLock.unlock(this.context);
        return tokens.a;
      }

      console.log("🔄 Calling refresh endpoint...");

      const res = await this.pbClient.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      const accessToken = (res as any).access_token;
      const newRefreshToken = (res as any).refresh_token;
      const expiresAt = (res as any).expires_at;

      if (!accessToken) {
        throw new Error("No access token in refresh response");
      }

      console.log("✅ Token refreshed successfully");

      // Save new tokens to cookies (source of truth)
      await CookieManager.set(
        accessToken,
        newRefreshToken,
        expiresAt,
        this.context,
      );

      await RefreshLock.unlock(this.context);

      return accessToken;
    } catch (error: any) {
      console.error("❌ Token refresh failed:", error.message || error);

      await RefreshLock.unlock(this.context);

      // Clear invalid session
      if (this.canRefreshTokens()) {
        await CookieManager.clear(this.context);
      }

      return null;
    }
  }

  /* =========================
     AUTH PUBLIC METHODS
  ========================= */

  /**
   * ✅ Check authentication (with auto-refresh if needed)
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

      await CookieManager.set(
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
      const tokens = await CookieManager.load(this.context);

      if (tokens.a) {
        await this.pvClient.authentication.SignOut({
          access_token: tokens.a,
          refresh_token: tokens.r ?? "",
        });
      }
    } catch (error) {
      console.error("Sign out error:", error);
    } finally {
      await CookieManager.clear(this.context);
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

      await CookieManager.set(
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

      await CookieManager.set(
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
   ✅ Distributed lock using cookies
========================= */
class RefreshLock {
  private static LOCK_KEY = "ckl";
  private static LOCK_DURATION = 5000; // 5 seconds
  private static POLL_INTERVAL = 100; // 100ms

  static async isLocked(context: ApiContext): Promise<boolean> {
    if (context === "client" || context === "server") {
      return false;
    }

    try {
      const cookieStore = await cookies();
      const lockValue = cookieStore.get(this.LOCK_KEY)?.value;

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
      const cookieStore = await cookies();

      cookieStore.set(this.LOCK_KEY, Date.now().toString(), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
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
      const cookieStore = await cookies();
      cookieStore.delete(this.LOCK_KEY);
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
   ✅ Single source of truth
========================= */
class CookieManager {
  static A = "cka"; // access token
  static R = "ckr"; // refresh token
  static E = "cke"; // expires at

  private static canWriteCookies(context: ApiContext): boolean {
    return (
      context === "middleware" || context === "action" || context === "route"
    );
  }

  private static canReadCookies(context: ApiContext): boolean {
    return context !== "client";
  }

  /**
   * ✅ Save tokens to cookies (source of truth)
   */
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
      const cookieStore = await cookies();
      const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
      };

      // Always encrypt sensitive tokens
      cookieStore.set(this.A, await CryptoUtils.encrypt(a), {
        ...options,
        maxAge: 60 * 60, // 1 hour
      });

      if (r) {
        cookieStore.set(this.R, await CryptoUtils.encrypt(r), {
          ...options,
          maxAge: 60 * 60 * 24 * 14, // 14 days
        });
      }

      if (e) {
        cookieStore.set(this.E, e.toString(), {
          ...options,
          maxAge: 60 * 60 * 24 * 14, // Match refresh token
        });
      }

      return true;
    } catch (error) {
      console.error("Failed to set cookies:", error);
      return false;
    }
  }

  /**
   * ✅ Load tokens from cookies (source of truth)
   */
  static async load(
    context: ApiContext = "server",
  ): Promise<{ a?: string; r?: string; e?: number }> {
    if (!this.canReadCookies(context)) {
      return { a: undefined, r: undefined, e: undefined };
    }

    try {
      const cookieStore = await cookies();

      const dec = async (name: string) => {
        const val = cookieStore.get(name)?.value;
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
        e: cookieStore.get(this.E)?.value
          ? Number(cookieStore.get(this.E)!.value)
          : undefined,
      };
    } catch (error) {
      console.warn("Could not load cookies:", error);
      return { a: undefined, r: undefined, e: undefined };
    }
  }

  /**
   * ✅ Clear all auth cookies
   */
  static async clear(context: ApiContext = "action"): Promise<boolean> {
    if (!this.canWriteCookies(context)) {
      console.warn(`Cannot clear cookies in context: ${context}`);
      return false;
    }

    try {
      const cookieStore = await cookies();
      cookieStore.delete(this.A);
      cookieStore.delete(this.R);
      cookieStore.delete(this.E);
      return true;
    } catch (error) {
      console.error("Could not clear cookies:", error);
      return false;
    }
  }
}

export default Api;
