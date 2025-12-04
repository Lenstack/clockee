import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { NextRequest, NextResponse } from "next/server";
import Client, { dto } from "@/generated/client";

if (!process.env.SESSION_SECRET) {
  throw new Error(
    "SESSION_SECRET environment variable is required. Generate one with: openssl rand -base64 32",
  );
}

if (process.env.SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be at least 32 characters long");
}

export const SESSION_CONFIG: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME || "app_session",
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "strict",
    maxAge: 60 * 60 * 24,
    path: "/",
  },
};

export type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
};

const REFRESH_THRESHOLD = 30_000;

export const getSession = async () => {
  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), SESSION_CONFIG);
};

type AuthContext = "server" | "client" | "action" | "middleware";
let globalAuthClient: AuthClient | null = null;

interface IAuthServer {
  signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse>;
  signIn(request: dto.SignInRequest): Promise<dto.SignInResponse>;
  signOut(request: dto.SignOutRequest): Promise<dto.SignOutResponse>;
  refreshToken(
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse>;
  isAuthenticated(): Promise<boolean>;
  getClient(): Client;
}

interface IAuthClient {
  signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse>;
  signIn(request: dto.SignInRequest): Promise<dto.SignInResponse>;
  signOut(request: dto.SignOutRequest): Promise<dto.SignOutResponse>;
}

class AuthServer implements IAuthServer {
  private client: Client;
  private context: AuthContext;
  private session?: IronSession<SessionData>;
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;

  constructor(context: AuthContext, session?: IronSession<SessionData>) {
    const baseUrl = process.env.API_URL || "http://localhost:4000";
    this.context = context;
    this.session = session;

    this.client = new Client(baseUrl, {
      auth: async () => {
        return this.ensureValidToken();
      },
    });
  }

  private async ensureValidToken(): Promise<string> {
    if (
      !this.session?.accessToken ||
      !this.session?.refreshToken ||
      !this.session.expiresAt
    ) {
      return "";
    }

    const now = Date.now();
    const expiresAtMs = this.session.expiresAt;
    const expiresIn = expiresAtMs - now;

    if (expiresIn <= REFRESH_THRESHOLD) {
      console.log(
        `🔄 Token expiring in ${Math.floor(expiresIn / 1000)}s - refreshing...`,
      );

      if (this.refreshPromise) {
        const res = await this.refreshPromise;
        return res.access_token;
      }

      return await this.performTokenRefresh();
    }

    return this.session.accessToken;
  }

  private async performTokenRefresh(): Promise<string> {
    this.refreshPromise = (async () => {
      try {
        console.log("🔄 Starting token refresh...");

        const directClient = new Client(
          process.env.API_URL || "http://localhost:4000",
          {},
        );

        const response = await directClient.authentication.RefreshToken({
          refresh_token: this.session!.refreshToken!,
        });

        console.log("✅ Token refresh successful");

        this.session!.accessToken = response.access_token;
        this.session!.refreshToken = response.refresh_token;
        this.session!.expiresAt = response.expires_at * 1000;
        await this.session!.save();

        return response;
      } catch (err) {
        console.error("❌ Error refreshing token:", err);
        console.error("🔒 Destroying session - user will need to login again");
        this.session?.destroy();

        return {
          access_token: "",
          refresh_token: "",
          expires_at: Date.now(),
        } as dto.RefreshTokenResponse;
      } finally {
        this.refreshPromise = null;
      }
    })();

    const refreshed = await this.refreshPromise;
    return refreshed.access_token;
  }

  async signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.client.authentication.SignUp(request);
  }

  async signIn(request: dto.SignInRequest): Promise<dto.SignInResponse> {
    const directClient = new Client(
      process.env.API_URL || "http://localhost:4000",
      {},
    );
    const response = await directClient.authentication.SignIn(request);

    if (this.session) {
      this.session.accessToken = response.access_token;
      this.session.refreshToken = response.refresh_token;
      this.session.expiresAt = response.expires_at * 1000;
      await this.session.save();
    }
    return response;
  }

  async signOut(request: dto.SignOutRequest): Promise<dto.SignOutResponse> {
    const response = await this.client.authentication.SignOut(request);

    if (this.session) {
      this.session.destroy();
    }
    return response;
  }

  async refreshToken(
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> {
    const response = await this.client.authentication.RefreshToken(request);
    if (this.session) {
      this.session.accessToken = response.access_token;
      this.session.refreshToken = response.refresh_token;
      this.session.expiresAt = response.expires_at * 1000;
      await this.session.save();
    }
    return response;
  }

  async isAuthenticated(): Promise<boolean> {
    if (!this.session) {
      return false;
    }
    const token = await this.ensureValidToken();
    return !!token;
  }

  getClient(): Client {
    return this.client;
  }
}
class AuthClient implements IAuthClient {
  private baseUrl = "/api/auth";

  constructor() {}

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

  signUp = async (request: dto.SignUpRequest) => {
    return this.fetchAPI("/sign-up", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signIn = async (request: dto.SignInRequest) => {
    return this.fetchAPI("/sign-in", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signOut = async (request: dto.SignOutRequest) => {
    return this.fetchAPI("/sign-out", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  me = async () => {
    return this.fetchAPI("/me", {
      method: "GET",
    });
  };

  refreshToken = async (request: dto.RefreshTokenRequest) => {
    return this.fetchAPI("/refresh-token", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };
}

export async function useAuthServer() {
  const session = await getSession();
  return new AuthServer("server", session);
}

export function useAuthClient() {
  if (typeof window === "undefined") {
    return new AuthClient();
  }

  if (!globalAuthClient) {
    globalAuthClient = new AuthClient();
  }

  return globalAuthClient;
}

export async function useAuthMiddleware(request: NextRequest): Promise<{
  authServer: AuthServer;
  session: IronSession<SessionData>;
  response: NextResponse;
}> {
  const response = NextResponse.next();
  const session = await getSession();
  const authServer = new AuthServer("middleware", session);
  return { authServer, session, response };
}

export function useAuthHandler() {
  const handler = async (request: NextRequest) => {
    try {
      const url = new URL(request.url);
      const action = url.pathname.split("/").pop();

      const session = await getSession();
      const auth = new AuthServer("server", session);

      const body = request.method !== "GET" ? await request.json() : null;
      let result;

      switch (action) {
        case "sign-up":
          if (request.method === "POST") result = await auth.signUp(body);
          break;

        case "sign-in":
          if (request.method === "POST") result = await auth.signIn(body);
          break;

        case "sign-out":
          if (request.method === "POST") result = await auth.signOut(body);
          break;

        case "refresh-token":
          if (request.method === "POST") result = await auth.refreshToken(body);
          break;

        case "is-authenticated":
          if (request.method === "GET") result = await auth.isAuthenticated();
          break;

        default:
          return NextResponse.json(
            { error: "Invalid action" },
            { status: 400 },
          );
      }

      await session.save();

      return NextResponse.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Internal server error";
      console.error("Auth Handler Error:", message);
      const status =
        message.includes("authentication") || message.includes("token")
          ? 401
          : 500;
      return NextResponse.json(
        {
          error: message,
        },
        { status: status },
      );
    }
  };

  return {
    GET: handler,
    POST: handler,
  };
}
