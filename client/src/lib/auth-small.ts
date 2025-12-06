// lib/auth.ts
import { getIronSession, IronSession } from "iron-session";
import Client, { dto } from "@/generated/client";
import { redirect } from "next/navigation";

const SESSION_PASSWORD = process.env.SESSION_SECRET!;
if (!SESSION_PASSWORD || SESSION_PASSWORD.length < 32) {
  throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
}

const sessionOptions = {
  password: SESSION_PASSWORD,
  cookieName: "app_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 30 * 24 * 60 * 60,
  },
} as const;

type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
};

// TokenManager ahora recibe y guarda la sesión completa
class TokenManager {
  constructor(private session: IronSession<SessionData>) {}

  private async refresh(): Promise<string> {
    if (!this.session.refreshToken) throw new Error("No refresh token");

    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.RefreshToken({
      refresh_token: this.session.refreshToken,
    });

    this.session.accessToken = res.access_token;
    this.session.refreshToken = res.refresh_token;
    this.session.expiresAt = res.expires_at * 1000;

    // Guardamos la sesión aquí mismo
    await this.session.save();

    return res.access_token;
  }

  async getValidToken(): Promise<string> {
    if (!this.session.accessToken || !this.session.expiresAt) {
      throw new Error("No session");
    }

    if (this.session.expiresAt <= Date.now()) {
      return await this.refresh();
    }

    // Refresh en background si queda menos de 10 minutos
    if (this.session.expiresAt - Date.now() < 10 * 60 * 1000) {
      this.refresh().catch(() => {});
    }

    return this.session.accessToken;
  }

  updateFromLogin(
    response:
      | dto.SignInResponse
      | dto.MagicLinkVerifyResponse
      | dto.SignInSocialCallbackResponse,
  ) {
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    // No guardamos aquí — lo hace el método que llama (signIn, verifyMagicLink, etc.)
  }

  async destroy() {
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.destroy();
  }

  // Exponer la sesión solo si es necesario (opcional)
  get rawSession() {
    return this.session;
  }
}

// Auth class — versión final corregida
export class Auth {
  private client: Client;
  private tokenManager: TokenManager;

  private constructor(session: IronSession<SessionData>) {
    this.tokenManager = new TokenManager(session);
    this.client = new Client(process.env.API_URL!, {
      auth: () => this.tokenManager.getValidToken(),
    });
  }

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      sessionOptions,
    );
    return new Auth(session);
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokenManager.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  // Métodos de login
  async signIn(params: dto.SignInRequest) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.SignIn(params);
    this.tokenManager.updateFromLogin(res);
    await this.tokenManager.rawSession.save(); // Aquí sí guardamos
    return res;
  }

  async verifyMagicLink(token: string) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.MagicLinkVerify({ token });
    this.tokenManager.updateFromLogin(res);
    await this.tokenManager.rawSession.save();
    return res;
  }

  async signOut() {
    try {
      await this.client.authentication.SignOut({
        access_token: this.tokenManager.rawSession.accessToken || "",
        refresh_token: this.tokenManager.rawSession.refreshToken || "",
      });
    } finally {
      await this.tokenManager.destroy();
    }
  }

  async getUser() {
    return await this.client.authentication.Me();
  }

  async requireAuth(redirectTo = "/sign-in") {
    try {
      await this.tokenManager.getValidToken();
    } catch {
      redirect(redirectTo);
    }
  }

  // Acceso directo a todos los servicios
  get agents() {
    return this.client.agents;
  }
  get authentication() {
    return this.client.authentication;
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
