import Client, { dto } from "@/generated/client";
import { getSession, SessionData } from "@/lib/session";
import { IronSession } from "iron-session";

type AuthContext = "server" | "client" | "action" | "middleware";

class Auth {
  private client: Client;
  private context: AuthContext;
  private session?: IronSession<SessionData>;

  constructor(context: AuthContext, session?: IronSession<SessionData>) {
    const baseUrl = process.env.API_URL || "http://localhost:4000";
    this.context = context;
    this.session = session;

    this.client = new Client(baseUrl, {
      auth: async () => {
        if (this.session) {
          return this.session.accessToken;
        }
        return undefined;
      },
    });
  }

  private async saveSession(data: SessionData) {
    if (this.session) {
      this.session.accessToken = data.accessToken;
      this.session.refreshToken = data.refreshToken;
      this.session.expiresAt = data.expiresAt;
      this.session.sessionVersion = data.sessionVersion;
      await this.session.save();
    }
  }

  private destroySession() {
    if (this.session) {
      this.session.destroy();
    }
  }

  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.client.authentication.SignUp(params);
  }

  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    return this.client.authentication.SignIn(params);
  }

  async signOut(params: dto.SignOutRequest): Promise<dto.SignOutResponse> {
    const response = await this.client.authentication.SignOut(params);
    if (response.code === 200) {
      this.session?.destroy();
    }
    return response;
  }

  async me(): Promise<dto.MeResponse | null> {
    return this.client.authentication.Me();
  }

  async isAuthenticated(): Promise<boolean> {
    if (!this.session) {
      return false;
    }
    return !!this.session.accessToken;
  }

  get apiClient(): Client {
    return this.client;
  }
}

class AuthClient {
  private baseUrl = "/api/auth";
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;
  private mePromise: Promise<dto.MeResponse | null> | null = null;
  private meCache: { data: dto.MeResponse; timestamp: number } | null = null;

  constructor() {
    this.baseUrl = "/api/auth";
  }

  private async fetchAPI(endpoint: string, options?: RequestInit) {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
      credentials: "include",
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: "Request failed" }));
      throw new Error(error.message || "Request failed");
    }

    return response.json();
  }

  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    this.meCache = null;
    this.mePromise = null;
    return this.fetchAPI("/sign-in", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.fetchAPI("/sign-up", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async signOut(): Promise<void> {
    await this.fetchAPI("/sign-out", { method: "POST" });
    this.meCache = null;
    this.mePromise = null;
  }

  async me(): Promise<dto.MeResponse | null> {
    return this.fetchAPI("/me", {
      method: "GET",
    });
  }

  async refresh(
    params: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> {
    return this.fetchAPI("/refresh", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return this.fetchAPI("/magic-link", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    return this.fetchAPI("/change-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return this.fetchAPI("/forget-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return this.fetchAPI("/reset-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  invalidateCache(): void {
    this.meCache = null;
    this.mePromise = null;
  }
}
