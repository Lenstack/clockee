import Client, { dto, Local } from "@/generated/client";

type ApiResponse<T = any> = {
  code: number;
  message?: string;
  data?: T;
};

export function createApi() {
  return new Api();
}

class Api {
  private pbClient: Client; // public / authless client (used for refresh / signIn)
  private pvClient: Client; // private / auth client (used for protected calls)
  private tokens = new TokenStore();
  private refresher = new TokenRefresher();

  constructor() {
    // authless client: must NOT provide `auth` here
    this.pbClient = new Client(Local, {});

    // protected client: provide auth hook (this will be called before each request)
    this.pvClient = new Client(Local, {
      auth: this.provideAuth.bind(this),
    });
  }

  /**
   * Called by the generated client before every request.
   * MUST NOT call protected SDK methods (use authless pbClient for that).
   */
  private async provideAuth(): Promise<string> {
    // If we have a valid, non-expired access token, return it immediately.
    if (!this.tokens.isExpired()) {
      return this.tokens.accessToken!;
    }

    // If there's no refresh token available, we cannot refresh.
    if (!this.tokens.refreshToken) {
      // ensure state is clean
      this.tokens.clear();
      throw new Error("Unauthenticated: no refresh token available");
    }

    // Single-flight refresh to avoid concurrent refreshes
    try {
      await this.refresher.refresh(async () => {
        // Call refresh using the authless client so we don't recursively call this auth provider.
        const res = await this.pbClient.authentication.RefreshToken({
          refresh_token: this.tokens.refreshToken!,
        });

        // Expect the backend to return at least an access_token and expires_at.
        // Optionally it may return a rotated refresh_token — apply if present.
        const accessToken = (res as any).access_token as string | undefined;
        const refreshToken = (res as any).refresh_token as string | undefined;
        const expiresAt = (res as any).expires_at as number | undefined;

        if (!accessToken) {
          // No access token in response -> treat as failed refresh.
          throw new Error("Refresh failed: no access_token returned");
        }

        // Correctly set tokens: access, refresh (if returned), expiresAt.
        this.tokens.set(accessToken, refreshToken, expiresAt);
      });
    } catch (err) {
      // On refresh failure, clear state and rethrow so caller knows they're unauthenticated.
      this.tokens.clear();
      throw err;
    }

    if (!this.tokens.accessToken) {
      // Something unexpected happened.
      throw new Error("Unauthenticated after refresh");
    }

    return this.tokens.accessToken;
  }

  // -------------------------
  // Authentication endpoints
  // -------------------------

  async signIn(
    request: dto.SignInRequest,
  ): Promise<ApiResponse<dto.SignInResponse>> {
    try {
      const res = await this.pbClient.authentication.SignIn(request);

      // Important: set(accessToken, refreshToken?, expiresAt?)
      this.tokens.set(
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
      // Use pvClient if signOut endpoint expects Authorization header,
      // otherwise use pbClient. Here we use pvClient to let the client send the current token.
      await this.pvClient.authentication.SignOut({
        access_token: this.tokens.accessToken ?? "",
        refresh_token: this.tokens.refreshToken ?? "",
      });

      this.tokens.clear();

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

      this.tokens.set(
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

      this.tokens.set(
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
      // This call will trigger provideAuth() automatically (and refresh if needed).
      await this.pvClient.authentication.Me();
      return true;
    } catch {
      return false;
    }
  }

  // Passthroughs for generated client groups (protected)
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
   TokenStore
   --------------------------- */
class TokenStore {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number; // unix seconds

  // Consider token expired if missing or past expiry. If expiresAt is unknown -> treat as expired.
  isExpired(): boolean {
    if (!this.accessToken) return true;
    if (!this.refreshToken) return true;
    if (!this.expiresAt) return true; // prefer refreshing when unsure
    return Math.floor(Date.now() / 1000) >= this.expiresAt - 30;
  }

  // set(accessToken, refreshToken?, expiresAt?)
  set(accessToken: string, refreshToken?: string, expiresAt?: number) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.expiresAt = expiresAt;
  }

  clear() {
    this.accessToken = undefined;
    this.refreshToken = undefined;
    this.expiresAt = undefined;
  }
}
