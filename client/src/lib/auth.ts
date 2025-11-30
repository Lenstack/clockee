import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import Client from "@/generated/client"; // Your generated Encore client

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

interface SessionData {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  organizationId?: string;
  isAuthenticated: boolean;
}

interface AuthConfig {
  sessionPassword: string;
  cookieName?: string;
  cookieOptions?: Partial<SessionOptions["cookieOptions"]>;
  baseURL?: string;
  refreshThreshold?: number; // seconds before expiry to trigger refresh
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const DEFAULT_CONFIG: Required<
  Omit<AuthConfig, "sessionPassword" | "baseURL">
> = {
  cookieName: "auth_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  },
  refreshThreshold: 300, // 5 minutes
};

// ============================================================================
// SESSION MANAGER
// ============================================================================

export class AuthManager {
  private config: Required<AuthConfig>;
  private sessionOptions: SessionOptions;
  private client: Client;

  constructor(config: AuthConfig) {
    if (!config.sessionPassword || config.sessionPassword.length < 32) {
      throw new Error("sessionPassword must be at least 32 characters long");
    }

    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      baseURL: config.baseURL || process.env.NEXT_PUBLIC_API_URL || "prod",
    };

    this.sessionOptions = {
      password: this.config.sessionPassword,
      cookieName: this.config.cookieName,
      cookieOptions: this.config.cookieOptions,
    };

    this.client = new Client(this.config.baseURL);
  }

  // ==========================================================================
  // SERVER-SIDE METHODS (use in Server Components, API Routes, Server Actions)
  // ==========================================================================

  /**
   * Get the current session (server-side only)
   */
  async getSession(): Promise<IronSession<SessionData>> {
    const cookieStore = await cookies();
    return getIronSession<SessionData>(cookieStore, this.sessionOptions);
  }

  /**
   * Check if user is authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    const session = await this.getSession();
    return session.isAuthenticated === true && !!session.accessToken;
  }

  /**
   * Get the authenticated API client with auto-refresh
   */
  async getAuthClient(): Promise<Client> {
    const session = await this.getSession();

    if (!session.isAuthenticated || !session.accessToken) {
      throw new Error("Not authenticated");
    }

    // Check if token needs refresh
    if (this.shouldRefreshToken(session.expiresAt)) {
      await this.refreshAccessToken();
      // Get updated session after refresh
      const updatedSession = await this.getSession();
      return this.client.with({ auth: updatedSession.accessToken });
    }

    return this.client.with({ auth: session.accessToken });
  }

  /**
   * Get session data without the client
   */
  async getSessionData(): Promise<SessionData | null> {
    const session = await this.getSession();
    if (!session.isAuthenticated) return null;

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
      userId: session.userId,
      organizationId: session.organizationId,
      isAuthenticated: session.isAuthenticated,
    };
  }

  /**
   * Sign in with credentials
   */
  async signIn(email: string, password: string, twoFactorCode?: string) {
    try {
      const response = await this.client.authentication.SignIn({
        email,
        password,
        two_factor_code: twoFactorCode || "",
      });

      await this.setSession({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
      });

      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: this.handleError(error) };
    }
  }

  /**
   * Sign up new user
   */
  async signUp(name: string, email: string, password: string) {
    try {
      const response = await this.client.authentication.SignUp({
        name,
        email,
        password,
      });

      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: this.handleError(error) };
    }
  }

  /**
   * Sign out and destroy session
   */
  async signOut() {
    try {
      const session = await this.getSession();

      if (session.accessToken && session.refreshToken) {
        // Call backend sign out
        await this.client
          .with({ auth: session.accessToken })
          .authentication.SignOut({
            access_token: session.accessToken,
            refresh_token: session.refreshToken,
          });
      }

      // Destroy session
      session.destroy();

      return { success: true };
    } catch (error) {
      // Always destroy session even if API call fails
      const session = await this.getSession();
      session.destroy();

      return { success: true, warning: this.handleError(error) };
    }
  }

  /**
   * Get current user info
   */
  async getCurrentUser() {
    try {
      const client = await this.getAuthClient();
      const response = await client.authentication.Me();

      // Update session with latest info
      const session = await this.getSession();
      session.userId = response.user.Id;
      session.organizationId = response.session.ActiveOrganizationId;
      await session.save();

      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: this.handleError(error) };
    }
  }

  /**
   * Switch organization
   */
  async switchOrganization(organizationId: string) {
    try {
      const client = await this.getAuthClient();
      const response = await client.authentication.SwitchOrganization({
        organization_id: organizationId,
      });

      // Update session
      const session = await this.getSession();
      session.organizationId = organizationId;
      await session.save();

      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: this.handleError(error) };
    }
  }

  // ==========================================================================
  // PRIVATE HELPER METHODS
  // ==========================================================================

  private async setSession(data: {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
  }) {
    const session = await this.getSession();

    session.accessToken = data.accessToken;
    session.refreshToken = data.refreshToken;
    session.expiresAt = data.expiresAt;
    session.isAuthenticated = true;

    await session.save();
  }

  private shouldRefreshToken(expiresAt?: number): boolean {
    if (!expiresAt) return false;

    const now = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = expiresAt - now;

    return timeUntilExpiry <= this.config.refreshThreshold;
  }

  private async refreshAccessToken() {
    const session = await this.getSession();

    if (!session.refreshToken) {
      throw new Error("No refresh token available");
    }

    try {
      const response = await this.client.authentication.RefreshToken({
        refresh_token: session.refreshToken,
      });

      session.accessToken = response.access_token;
      session.refreshToken = response.refresh_token;
      session.expiresAt = response.expires_at;

      await session.save();
    } catch (error) {
      // If refresh fails, destroy session
      session.destroy();
      throw new Error("Session expired. Please sign in again.");
    }
  }

  private handleError(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return "An unknown error occurred";
  }
}

// ============================================================================
// CLIENT-SIDE UTILITIES (use in Client Components)
// ============================================================================

/**
 * Client-side auth actions (call these from client components via Server Actions)
 */
export const createAuthActions = (auth: AuthManager) => ({
  signIn: async (email: string, password: string, twoFactorCode?: string) => {
    "use server";
    return auth.signIn(email, password, twoFactorCode);
  },

  signUp: async (name: string, email: string, password: string) => {
    "use server";
    return auth.signUp(name, email, password);
  },

  signOut: async () => {
    "use server";
    return auth.signOut();
  },

  getCurrentUser: async () => {
    "use server";
    return auth.getCurrentUser();
  },

  getSessionData: async () => {
    "use server";
    return auth.getSessionData();
  },

  isAuthenticated: async () => {
    "use server";
    return auth.isAuthenticated();
  },

  switchOrganization: async (organizationId: string) => {
    "use server";
    return auth.switchOrganization(organizationId);
  },
});

// ============================================================================
// SINGLETON INSTANCE & EXPORTS
// ============================================================================

/**
 * Initialize the auth manager (call once in your app)
 */
export function createAuth(config: AuthConfig) {
  const auth = new AuthManager(config);
  return {
    manager: auth,
    actions: createAuthActions(auth),
  };
}

// ============================================================================
// EXAMPLE USAGE
// ============================================================================

/*

// 1. Initialize in a central auth config file (e.g., lib/auth.ts):

import { createAuth } from './auth';

export const { manager: auth, actions: authActions } = createAuth({
  sessionPassword: process.env.SESSION_SECRET!, // Min 32 chars
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  cookieName: 'my_app_session',
});

// 2. Use in Server Components:

import { auth } from '@/lib/auth';

export default async function ProfilePage() {
  const isAuth = await auth.isAuthenticated();

  if (!isAuth) {
    redirect('/login');
  }

  const { data: userData } = await auth.getCurrentUser();

  return <div>Welcome {userData?.user.Name}</div>;
}

// 3. Use in API Routes/Server Actions:

import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const client = await auth.getAuthClient();
    const appointments = await client.scheduling.GetAppointments();
    return Response.json(appointments);
  } catch (error) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

// 4. Use in Client Components:

'use client';
import { authActions } from '@/lib/auth';
import { useRouter } from 'next/navigation';

export function LoginForm() {
  const router = useRouter();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const result = await authActions.signIn(
      formData.get('email') as string,
      formData.get('password') as string
    );

    if (result.success) {
      router.push('/dashboard');
    } else {
      alert(result.error);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="email" type="email" required />
      <input name="password" type="password" required />
      <button type="submit">Sign In</button>
    </form>
  );
}

// 5. Middleware protection (middleware.ts):

import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function middleware() {
  const isAuth = await auth.isAuthenticated();

  if (!isAuth) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export const config = {
  matcher: ['/dashboard/:path*', '/profile/:path*']
};

*/
