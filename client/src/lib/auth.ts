import Client, { dto } from "@/generated/client";
import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { NextRequest, NextResponse } from "next/server";

export const SESSION_CONFIG: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME || "app_session",
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "strict",
    maxAge: 60 * 60 * 24, // 24h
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

const ME_CACHE_TTL = 10_000; // 10s
const TOKEN_TOLERANCE = 5_000; // 5s
const REFRESH_THRESHOLD = 30_000; // 30s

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
        return this.session?.accessToken;
      },
    });
  }

  async signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.client.authentication.SignUp(request);
  }

  async signIn(request: dto.SignInRequest): Promise<dto.SignInResponse> {
    const response = await this.client.authentication.SignIn(request);
    if (this.session) {
      this.session.accessToken = response.access_token;
      this.session.refreshToken = response.refresh_token;
      this.session.expiresAt = response.expires_at;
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
      this.session.expiresAt = response.expires_at;
      await this.session.save();
    }
    return response;
  }

  async isAuthenticated(): Promise<boolean> {
    if (!this.session) {
      return false;
    }
    return !!this.session.accessToken;
  }

  getClient(): Client {
    return this.client;
  }
}

class AuthClient implements IAuthClient {
  private baseUrl = "/api/auth";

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

  async signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.fetchAPI("/sign-up", {
      method: "POST",
      body: JSON.stringify(request),
    });
  }

  async signIn(request: dto.SignInRequest): Promise<dto.SignInResponse> {
    return this.fetchAPI("/sign-in", {
      method: "POST",
      body: JSON.stringify(request),
    });
  }

  async signOut(request: dto.SignOutRequest): Promise<dto.SignOutResponse> {
    return this.fetchAPI("/sign-out", {
      method: "POST",
      body: JSON.stringify(request),
    });
  }

  async refreshToken(
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> {
    return this.fetchAPI("/refresh-token", {
      method: "POST",
      body: JSON.stringify(request),
    });
  }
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
      const pathSegments = url.pathname.split("/").filter(Boolean);
      const action = pathSegments[pathSegments.length - 1];

      const handleWithSession = async (
        callback: (auth: AuthServer) => Promise<any>,
      ) => {
        const tempResponse = NextResponse.json({ success: true });
        const session = await getSession();
        const auth = new AuthServer("server", session);
        const result = await callback(auth);

        const finalResponse = NextResponse.json(result);
        const cookies = tempResponse.headers.get("set-cookie");
        if (cookies) {
          finalResponse.headers.set("set-cookie", cookies);
        }
        return finalResponse;
      };

      switch (action) {
        case "sign-up":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.signUp(body));
          }
          break;
        case "sign-in":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.signIn(body));
          }
          break;
        case "sign-out":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.signOut(body));
          }
          break;
        case "refresh-token":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.refreshToken(body));
          }
          break;
        case "is-authenticated":
          if (request.method === "GET") {
            return handleWithSession((auth) => auth.isAuthenticated());
          }
          break;
        default:
          return NextResponse.json(
            { error: "Invalid action" },
            { status: 400 },
          );
      }
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Internal server error",
        },
        { status: 500 },
      );
    }
  };

  return {
    GET: handler,
    POST: handler,
    PUT: handler,
    DELETE: handler,
    PATCH: handler,
  };
}
