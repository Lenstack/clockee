import Client, { dto, Local } from "@/generated/client";

/* =========================
   Types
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
  private refresher = new TokenRefresher();

  constructor() {
    // PUBLIC (no auth middleware)
    this.pbClient = new Client(Local, {});
    // PRIVATE (always authenticated)
    this.pvClient = new Client(Local, {
      auth: this.provideAuth.bind(this),
    });
  }

  /* =========================
     AUTH PROVIDER (PRIVATE)
  ========================= */
  private async provideAuth(): Promise<string> {
    await this.tokens.load();

    // Valid access token
    if (!this.tokens.isExpired()) {
      return this.tokens.accessToken!;
    }

    // No refresh token → cannot authenticate
    if (!this.tokens.refreshToken) {
      await this.tokens.clearInMemory(); // Only clear in-memory, don't modify cookies
      throw new Error("Auth required for this endpoint");
    }

    // Single-flight refresh
    await this.refresher.refresh(async () => {
      const res = await this.pbClient.authentication.RefreshToken({
        refresh_token: this.tokens.refreshToken!,
      });
      const accessToken = (res as any).access_token as string | undefined;
      const refreshToken = (res as any).refresh_token as string | undefined;
      const expiresAt = (res as any).expires_at as number | undefined;

      if (!accessToken) {
        throw new Error("Refresh failed");
      }

      // Store in memory only - cookies will be updated by a Server Action
      this.tokens.setInMemory(accessToken, refreshToken, expiresAt);
    });

    return this.tokens.accessToken!;
  }

  /* =========================
     PUBLIC AUTH ENDPOINTS (Server Actions)
  ========================= */
  async signIn(
    request: dto.SignInRequest,
  ): Promise<ApiResponse<dto.SignInResponse>> {
    "use server"; // Mark as Server Action
    try {
      const res = await this.pbClient.authentication.SignIn(request);
      await this.tokens.set(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
      );
      return { code: 200, message: "sign in successful", data: res };
    } catch {
      return { code: 400, message: "sign in failed" };
    }
  }

  async signInSocial(
    request: dto.SignInSocialRequest,
  ): Promise<ApiResponse<dto.SignInSocialResponse>> {
    "use server";
    try {
      const response = await this.pbClient.authentication.SignInSocial(request);
      return { code: 200, message: "social sign-in initiated", data: response };
    } catch {
      return { code: 400, message: "social sign-in failed" };
    }
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ): Promise<ApiResponse<void>> {
    "use server";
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
      return { code: 200, message: "social sign-in successful" };
    } catch {
      return { code: 400, message: "social sign-in failed" };
    }
  }

  async magicLinkVerify(
    request: dto.MagicLinkVerifyRequest,
  ): Promise<ApiResponse<void>> {
    "use server";
    try {
      const res = await this.pbClient.authentication.MagicLinkVerify(request);
      await this.tokens.set(
        (res as any).access_token,
        (res as any).refresh_token,
        (res as any).expires_at,
      );
      return { code: 200, message: "magic link verified" };
    } catch {
      return { code: 400, message: "magic link verification failed" };
    }
  }

  /* =========================
     PRIVATE AUTH ENDPOINTS
  ========================= */
  async signOut(): Promise<ApiResponse<void>> {
    "use server";
    try {
      await this.tokens.load();
      await this.pvClient.authentication.SignOut({
        access_token: this.tokens.accessToken ?? "",
        refresh_token: this.tokens.refreshToken ?? "",
      });
      await this.tokens.clear();
      return { code: 200, message: "sign out successful" };
    } catch {
      return { code: 400, message: "sign out failed" };
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokens.load();
      return !!this.tokens.refreshToken;
    } catch {
      return false;
    }
  }

  /* =========================
     Server Action to persist tokens
  ========================= */
  async persistTokens(): Promise<void> {
    "use server";
    if (this.tokens.accessToken) {
      await CookieManager.set(
        this.tokens.accessToken,
        this.tokens.refreshToken,
        this.tokens.expiresAt,
      );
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
   TOKEN REFRESHER
========================= */
class TokenRefresher {
  private inflight: Promise<void> | null = null;

  refresh(fn: () => Promise<void>) {
    if (!this.inflight) {
      this.inflight = fn().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }
}

/* =========================
   CRYPTO
========================= */
class CryptoUtils {
  private static async key(): Promise<CryptoKey> {
    const secret = process.env.COOKIE_SECRET;
    if (!secret) throw new Error("COOKIE_SECRET missing");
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
    return Buffer.from(
      new Uint8Array([...iv, ...new Uint8Array(encrypted)]),
    ).toString("base64");
  }

  static async decrypt(value: string): Promise<string> {
    const buf = Buffer.from(value, "base64");
    const iv = buf.subarray(0, 12);
    const data = buf.subarray(12);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      await this.key(),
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
    const cookieStore = await import("next/headers");
    const c = await cookieStore.cookies();

    c.set({
      name: this.A,
      value: await CryptoUtils.encrypt(a),
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      maxAge: 600, // 10 minutes
    });
    if (r) {
      c.set({
        name: this.R,
        value: await CryptoUtils.encrypt(r),
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/",
        maxAge: 604800, // 14 days
      });
    }
    if (e) {
      c.set({
        name: this.E,
        value: e.toString(),
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/",
      });
    }
  }

  static async load() {
    const cookieStore = await import("next/headers");
    const c = await cookieStore.cookies();

    const loadEncrypted = async (name: string): Promise<string | undefined> => {
      const cookie = c.get(name);
      if (!cookie?.value) return undefined;
      try {
        return await CryptoUtils.decrypt(cookie.value);
      } catch {
        // Tampered/invalid cookie → treat as missing
        return undefined;
      }
    };

    return {
      a: await loadEncrypted(this.A),
      r: await loadEncrypted(this.R),
      e: c.get(this.E)?.value ? Number(c.get(this.E)!.value) : undefined,
    };
  }

  static async clear() {
    const cookieStore = await import("next/headers");
    const c = await cookieStore.cookies();

    c.delete(this.A);
    c.delete(this.R);
    c.delete(this.E);
  }
}

/* =========================
   TOKEN STORE
========================= */
class TokenStore {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  private loaded = false;

  async load() {
    if (this.loaded) return;
    const t = await CookieManager.load();
    this.accessToken = t.a;
    this.refreshToken = t.r;
    this.expiresAt = t.e;
    this.loaded = true;
  }

  isExpired() {
    if (!this.accessToken || !this.refreshToken || !this.expiresAt) return true;
    return Date.now() / 1000 >= this.expiresAt - 30;
  }

  // In-memory only update (safe during render)
  setInMemory(a: string, r?: string, e?: number) {
    this.accessToken = a;
    this.refreshToken = r;
    this.expiresAt = e;
    this.loaded = true;
  }

  // Full update with cookie persistence (Server Action only)
  async set(a: string, r?: string, e?: number) {
    this.setInMemory(a, r, e);
    await CookieManager.set(a, r, e);
  }

  clearInMemory() {
    this.accessToken = undefined;
    this.refreshToken = undefined;
    this.expiresAt = undefined;
    this.loaded = false;
  }

  async clear() {
    this.clearInMemory();
    await CookieManager.clear();
  }
}

export default Api;
