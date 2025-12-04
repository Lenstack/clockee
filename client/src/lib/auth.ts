// auth.ts (Módulo de Autenticación Central)

import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { NextRequest, NextResponse } from "next/server";

// ASUMIMOS que estos imports de tu cliente generado son correctos.
// Reemplaza con tus rutas reales si es necesario.
import Client, { dto } from "@/generated/client";

// --- 1. Configuración de Entorno y Constantes ---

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
    httpOnly: true, // 🛡️ Clave para mitigar XSS
    sameSite: "strict",
    maxAge: 60 * 60 * 24, // 24 horas de persistencia de la sesión
    path: "/",
  },
};

// --- 2. Tipos de Sesión y Constantes de Tiempo ---

export type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  // expiresAt se guarda en MILISEGUNDOS
  expiresAt?: number;
  sessionVersion?: number;
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
};

// 30 segundos: Iniciar refresh 30s ANTES de que expire el Access Token
const REFRESH_THRESHOLD = 30_000;

// Función auxiliar para obtener la sesión de Iron Session
export const getSession = async () => {
  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), SESSION_CONFIG);
};

// --- 3. Interfaces y Tipos ---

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

// Convertimos a milisegundos si es un valor de 10 dígitos (segundos).
// En esta implementación, ya no se usa toMilliseconds() en ensureValidToken
// porque guardamos en milisegundos en signIn/refreshToken.
const toMilliseconds = (timestamp: number): number => {
  // Si el valor es de 10 dígitos (segundos), lo multiplicamos
  return timestamp > 9999999999 ? timestamp : timestamp * 1000;
};

// --- 4. Clase AuthServer (Lógica del Servidor) ---

class AuthServer implements IAuthServer {
  private client: Client;
  private context: AuthContext;
  private session?: IronSession<SessionData>;
  // Promesa para manejar la concurrencia: evita múltiples llamadas de refresh
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;

  constructor(context: AuthContext, session?: IronSession<SessionData>) {
    const baseUrl = process.env.API_URL || "http://localhost:4000";
    this.context = context;
    this.session = session;

    this.client = new Client(baseUrl, {
      // 🚨 INTEGRACIÓN DEL REFRESH: Se llama antes de cada petición API 🚨
      auth: async () => {
        return this.ensureValidToken();
      },
    });
  }

  /**
   * Verifica la expiración del Access Token y ejecuta el refresh si es necesario.
   */
  private async ensureValidToken(): Promise<string> {
    if (
      !this.session?.accessToken ||
      !this.session?.refreshToken ||
      !this.session.expiresAt
    ) {
      return "";
    }

    const now = Date.now();
    // this.session.expiresAt ya está en MILISEGUNDOS, gracias a signIn/refreshToken
    const expiresAtMs = this.session.expiresAt;
    const expiresIn = expiresAtMs - now;

    // Token expirando o expirado (dentro del umbral de 30s)
    if (expiresIn <= REFRESH_THRESHOLD) {
      console.log(
        `🔄 Token expiring in ${Math.floor(expiresIn / 1000)}s - refreshing...`,
      );

      // Si ya hay un refresh en curso, esperamos esa promesa.
      if (this.refreshPromise) {
        const res = await this.refreshPromise;
        return res.access_token;
      }

      // Iniciar el proceso de refresh.
      return await this.performTokenRefresh();
    }

    // El token todavía es válido.
    return this.session.accessToken;
  }

  /**
   * Ejecuta la llamada al backend para obtener un nuevo par de tokens.
   */
  private async performTokenRefresh(): Promise<string> {
    // Inicializa la promesa para que otros hilos esperen
    this.refreshPromise = (async () => {
      try {
        console.log("🔄 Starting token refresh...");

        // Crea un cliente directo (sin auth callback) para evitar recursión.
        const directClient = new Client(
          process.env.API_URL || "http://localhost:4000",
          {},
        );

        const response = await directClient.authentication.RefreshToken({
          refresh_token: this.session!.refreshToken!,
        });

        console.log("✅ Token refresh successful");

        // 🚨 GUARDADO CRUCIAL: Guardamos la expiración en MILISEGUNDOS 🚨
        this.session!.accessToken = response.access_token;
        this.session!.refreshToken = response.refresh_token;
        this.session!.expiresAt = response.expires_at * 1000; // Multiplicar por 1000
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
        // Limpia la promesa al finalizar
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
    // Usar un cliente directo para el sign-in inicial
    const directClient = new Client(
      process.env.API_URL || "http://localhost:4000",
      {},
    );
    const response = await directClient.authentication.SignIn(request);

    if (this.session) {
      this.session.accessToken = response.access_token;
      this.session.refreshToken = response.refresh_token;
      this.session.expiresAt = response.expires_at * 1000; // Guardado en milisegundos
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
      this.session.expiresAt = response.expires_at * 1000; // Guardado en milisegundos
      await this.session.save();
    }
    return response;
  }

  async isAuthenticated(): Promise<boolean> {
    if (!this.session) {
      return false;
    }
    // Llamamos a ensureValidToken para forzar un refresh si es necesario
    const token = await this.ensureValidToken();
    return !!token;
  }

  getClient(): Client {
    return this.client;
  }
}

// --- 5. Clase AuthClient (Lógica del Cliente/Navegador) ---

class AuthClient implements IAuthClient {
  private baseUrl = "/api/auth";

  constructor() {}

  private async fetchAPI(endpoint: string, options?: RequestInit) {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        // La cookie de Iron Session se envía automáticamente (credentials: "include")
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

// --- 6. Hooks y Helpers de Exportación ---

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
      // Extrae la acción: sign-in, sign-out, etc.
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
          // El refresh automático se maneja internamente por ensureValidToken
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

      // Guardar la sesión después de cualquier acción de escritura (signIn/signOut/refreshToken)
      await session.save();

      return NextResponse.json(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Internal server error";
      console.error("Auth Handler Error:", message);
      return NextResponse.json(
        {
          error: message,
        },
        { status: 500 },
      );
    }
  };

  // Exporta el handler para Next.js Route Handlers
  return {
    GET: handler,
    POST: handler,
  };
}
