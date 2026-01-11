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
  private client: Client;
  private tokens = new TokenStore();
  private refresher = new TokenRefresher();

  constructor() {
    this.client = new Client(Local, {
      auth: this.provideAuth.bind(this),
    });
  }

  /**
   * This function is called by Encore BEFORE EVERY REQUEST.
   * This is where refresh logic MUST live.
   */
  private async provideAuth(): Promise<string> {
    if (!this.tokens.isExpired()) {
      return this.tokens.accessToken!;
    }

    await this.refresher.refresh(async () => {
      const res = await this.client.authentication.RefreshToken({
        refresh_token: this.tokens.refreshToken!,
      });

      this.tokens.set((res as any).access_token, (res as any).expires_at);
    });

    if (!this.tokens.accessToken) {
      throw new Error("Unauthenticated");
    }

    return this.tokens.accessToken;
  }

  async signIn(
    request: dto.SignInRequest,
  ): Promise<ApiResponse<dto.SignInResponse>> {
    try {
      const res = await this.client.authentication.SignIn(request);

      this.tokens.set((res as any).access_token, (res as any).expires_at);

      return {
        code: 200,
        message: "sign in has been successful",
        data: res,
      };
    } catch {
      return {
        code: 400,
        message: "sign in failed",
      };
    }
  }

  async signOut(): Promise<ApiResponse<void>> {
    try {
      await this.client.authentication.SignOut({
        access_token: this.tokens.accessToken!,
        refresh_token: this.tokens.refreshToken!,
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
      const res = await this.client.authentication.MagicLinkVerify(request);

      this.tokens.set((res as any).access_token, (res as any).expires_at);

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
      const res = await this.client.authentication.SignInSocialCallback(
        provider,
        request,
      );

      this.tokens.set((res as any).access_token, (res as any).expires_at);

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
      await this.client.authentication.Me();
      return true;
    } catch {
      return false;
    }
  }

  get agents() {
    return this.client.agents;
  }
  get authentication() {
    return this.client.authentication;
  }
  get integrations() {
    return this.client.integrations;
  }
  get invoicing() {
    return this.client.invoicing;
  }
  get messaging() {
    return this.client.messaging;
  }
  get notifications() {
    return this.client.notifications;
  }
  get payments() {
    return this.client.payments;
  }
  get reviews() {
    return this.client.reviews;
  }
  get scheduling() {
    return this.client.scheduling;
  }
  get subscriptions() {
    return this.client.subscriptions;
  }
  get usage() {
    return this.client.usage;
  }
}

class TokenRefresher {
  private refreshPromise: Promise<void> | null = null;

  async refresh(fn: () => Promise<void>) {
    if (!this.refreshPromise) {
      this.refreshPromise = fn().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }
}

class TokenStore {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number; // unix seconds

  isExpired(): boolean {
    if (!this.accessToken) return true;
    if (!this.refreshToken) return true;
    if (!this.expiresAt) return false;
    return Math.floor(Date.now() / 1000) >= this.expiresAt - 30;
  }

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
