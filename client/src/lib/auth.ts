// auth.ts - Updated with proper type handling
import Client, {
  type BaseURL,
  type ClientOptions,
  APIError,
} from "@/generated/client";
import type { entities } from "@/generated/client";

// ==================== Types & Interfaces ====================
// Use the generated types directly or create compatible interfaces
export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number; // Unix timestamp in milliseconds
}

// AuthUser type that matches the generated entities.User
export type AuthUser = {
  Id: string;
  Name: string;
  Email: string;
  EmailVerified: boolean;
  Image?: string;
  Role: string;
  // Include other fields from entities.User that you need
  Timezone?: string;
  Locale?: string;
  TwoFactorEnabled?: boolean;
  LastLoginAt?: string;
  CreatedAt?: string;
  UpdatedAt?: string;
};

export interface AuthSession {
  user: AuthUser;
  session: entities.Session;
  subscription?: entities.Subscription;
}

export type AuthState = {
  isAuthenticated: boolean;
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
};

export type AuthListener = (state: AuthState) => void;

export interface SignInCredentials {
  email: string;
  password: string;
  two_factor_code?: string;
}

export interface SignUpCredentials {
  name: string;
  email: string;
  password: string;
}

export interface AuthConfig {
  baseURL: BaseURL;
  clientOptions?: ClientOptions;
  storage?: Storage;
  tokenRefreshMargin?: number; // seconds before expiry to refresh token
  autoRefreshToken?: boolean;
  onAuthStateChange?: (state: AuthState) => void;
}

// ==================== Constants ====================
const DEFAULT_TOKEN_REFRESH_MARGIN = 300; // 5 minutes
const STORAGE_KEYS = {
  TOKENS: "clockee_auth_tokens",
  USER: "clockee_auth_user",
  SESSION: "clockee_auth_session",
};

// ==================== Helper Functions ====================
function transformToAuthUser(user: entities.User): AuthUser {
  return {
    Id: user.Id,
    Name: user.Name,
    Email: user.Email,
    EmailVerified: user.EmailVerified,
    Image: user.Image,
    Role: user.Role,
    Timezone: user.Timezone,
    Locale: user.Locale,
    TwoFactorEnabled: user.TwoFactorEnabled,
    LastLoginAt: user.LastLoginAt,
    CreatedAt: user.CreatedAt,
    UpdatedAt: user.UpdatedAt,
  };
}

function transformToStoredUser(user: AuthUser): StoredUser {
  return {
    id: user.Id,
    name: user.Name,
    email: user.Email,
    email_verified: user.EmailVerified,
    image: user.Image,
    role: user.Role,
    timezone: user.Timezone,
    locale: user.Locale,
    two_factor_enabled: user.TwoFactorEnabled,
    last_login_at: user.LastLoginAt,
    created_at: user.CreatedAt,
    updated_at: user.UpdatedAt,
  };
}

function transformFromStoredUser(stored: StoredUser): AuthUser {
  return {
    Id: stored.id,
    Name: stored.name,
    Email: stored.email,
    EmailVerified: stored.email_verified,
    Image: stored.image,
    Role: stored.role,
    Timezone: stored.timezone,
    Locale: stored.locale,
    TwoFactorEnabled: stored.two_factor_enabled,
    LastLoginAt: stored.last_login_at,
    CreatedAt: stored.created_at,
    UpdatedAt: stored.updated_at,
  };
}

// Internal storage type (camelCase for JavaScript convention)
interface StoredUser {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  image?: string;
  role: string;
  timezone?: string;
  locale?: string;
  two_factor_enabled?: boolean;
  last_login_at?: string;
  created_at?: string;
  updated_at?: string;
}

// ==================== Auth Manager ====================
export class AuthManager {
  private client: Client;
  private storage: Storage;
  private tokenRefreshMargin: number;
  private autoRefreshToken: boolean;
  private refreshTimeout: NodeJS.Timeout | null = null;
  private listeners: Set<AuthListener> = new Set();
  private state: AuthState = {
    isAuthenticated: false,
    user: null,
    isLoading: false,
    error: null,
  };

  constructor(config: AuthConfig) {
    this.storage =
      config.storage ||
      (typeof window !== "undefined" ? window.localStorage : (null as any));
    this.tokenRefreshMargin =
      config.tokenRefreshMargin || DEFAULT_TOKEN_REFRESH_MARGIN;
    this.autoRefreshToken = config.autoRefreshToken ?? true;

    // Create client with auth middleware
    this.client = new Client(config.baseURL, {
      ...config.clientOptions,
      auth: () => this.getAccessToken(),
    });

    // Initialize from storage
    this.initializeFromStorage();

    // Set up auto-refresh if enabled
    if (this.autoRefreshToken && this.state.isAuthenticated) {
      this.scheduleTokenRefresh();
    }

    // Add config listener if provided
    if (config.onAuthStateChange) {
      this.addListener(config.onAuthStateChange);
    }
  }

  // ==================== Public API ====================
  async signIn(credentials: SignInCredentials): Promise<AuthSession> {
    this.setState({ isLoading: true, error: null });

    try {
      const response = await this.client.authentication.SignIn({
        email: credentials.email,
        password: credentials.password,
        two_factor_code: credentials.two_factor_code || "",
      });

      const tokens: AuthTokens = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at * 1000, // Convert to milliseconds
      };

      this.saveTokens(tokens);

      // Get user session
      const session = await this.getCurrentSession();

      this.setState({
        isAuthenticated: true,
        user: session.user,
        isLoading: false,
      });

      return session;
    } catch (error) {
      this.setState({
        isLoading: false,
        error: this.getErrorMessage(error),
      });
      throw error;
    }
  }

  async signInWithMagicLink(email: string): Promise<void> {
    this.setState({ isLoading: true, error: null });

    try {
      await this.client.authentication.SignInMagicLink({ email });
      this.setState({ isLoading: false });
    } catch (error) {
      this.setState({
        isLoading: false,
        error: this.getErrorMessage(error),
      });
      throw error;
    }
  }

  async verifyMagicLink(token: string): Promise<AuthTokens> {
    this.setState({ isLoading: true, error: null });

    try {
      const response = await this.client.authentication.MagicLinkVerify({
        token,
      });

      const tokens: AuthTokens = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at * 1000,
      };

      this.saveTokens(tokens);
      this.setState({ isLoading: false });

      return tokens;
    } catch (error) {
      this.setState({
        isLoading: false,
        error: this.getErrorMessage(error),
      });
      throw error;
    }
  }

  async signInSocial(provider: string): Promise<string> {
    this.setState({ isLoading: true, error: null });

    try {
      const response = await this.client.authentication.SignInSocial({
        provider,
      });
      this.setState({ isLoading: false });
      return response.redirect_url;
    } catch (error) {
      this.setState({
        isLoading: false,
        error: this.getErrorMessage(error),
      });
      throw error;
    }
  }

  async signUp(credentials: SignUpCredentials): Promise<void> {
    this.setState({ isLoading: true, error: null });

    try {
      await this.client.authentication.SignUp({
        name: credentials.name,
        email: credentials.email,
        password: credentials.password,
      });

      this.setState({ isLoading: false });
    } catch (error) {
      this.setState({
        isLoading: false,
        error: this.getErrorMessage(error),
      });
      throw error;
    }
  }

  async signOut(): Promise<void> {
    this.setState({ isLoading: true });

    try {
      const tokens = this.getTokens();
      if (tokens) {
        await this.client.authentication.SignOut({
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
        });
      }
    } catch (error) {
      console.warn("Error during sign out:", error);
      // Continue with local signout even if API call fails
    } finally {
      this.clearAuth();
      this.setState({
        isAuthenticated: false,
        user: null,
        isLoading: false,
      });
    }
  }

  async getCurrentSession(): Promise<AuthSession> {
    try {
      const response = await this.client.authentication.Me();

      const authUser = transformToAuthUser(response.user);
      this.saveUser(authUser);

      return {
        user: authUser,
        session: response.session,
        subscription: response.subscription,
      };
    } catch (error) {
      // If unauthorized, clear auth state
      if (this.isUnauthorizedError(error)) {
        this.clearAuth();
        this.setState({
          isAuthenticated: false,
          user: null,
          error: "Session expired. Please sign in again.",
        });
      }
      throw error;
    }
  }

  async refreshTokens(): Promise<AuthTokens> {
    const tokens = this.getTokens();

    if (!tokens?.refresh_token) {
      throw new Error("No refresh token available");
    }

    try {
      const response = await this.client.authentication.RefreshToken({
        refresh_token: tokens.refresh_token,
      });

      const newTokens: AuthTokens = {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at * 1000, // Convert to milliseconds
      };

      this.saveTokens(newTokens);
      this.scheduleTokenRefresh();

      return newTokens;
    } catch (error) {
      this.clearAuth();
      this.setState({
        isAuthenticated: false,
        user: null,
        error: "Session expired. Please sign in again.",
      });
      throw error;
    }
  }

  async resetPassword(email: string): Promise<void> {
    await this.client.authentication.ForgetPassword({ email });
  }

  async verifyEmail(token: string): Promise<void> {
    await this.client.authentication.VerifyEmail({ token });
  }

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    await this.client.authentication.ChangePassword({
      current_password: currentPassword,
      new_password: newPassword,
    });
  }

  async enableTwoFactor(
    code: string,
  ): Promise<{ secret: string; backup_codes: string[] }> {
    const response = await this.client.authentication.EnableTwoFactor({ code });
    return {
      secret: response.secret,
      backup_codes: response.backup_codes,
    };
  }

  async verifyTwoFactor(code: string): Promise<void> {
    await this.client.authentication.VerifyTwoFactor({ code });
  }

  async disableTwoFactor(): Promise<void> {
    await this.client.authentication.DisableTwoFactor();
  }

  async generateBackupCodes(): Promise<string[]> {
    const response = await this.client.authentication.GenerateBackupCodes();
    return response.backup_codes;
  }

  // ==================== Token Management ====================
  async getAccessToken(): Promise<string | undefined> {
    const tokens = this.getTokens();

    if (!tokens) {
      return undefined;
    }

    // Check if token needs refresh
    const now = Date.now();
    const expiresIn = tokens.expires_at - now;

    if (expiresIn <= 0) {
      // Token expired, try to refresh
      try {
        const newTokens = await this.refreshTokens();
        return newTokens.access_token;
      } catch (error) {
        return undefined;
      }
    }

    if (expiresIn <= this.tokenRefreshMargin * 1000 && this.autoRefreshToken) {
      // Token about to expire, refresh it in background
      this.refreshTokens().catch((error) => {
        console.warn("Background token refresh failed:", error);
      });
    }

    return tokens.access_token;
  }

  // ==================== State Management ====================
  getState(): AuthState {
    return { ...this.state };
  }

  addListener(listener: AuthListener): () => void {
    this.listeners.add(listener);
    // Immediately call with current state
    listener(this.getState());

    return () => {
      this.listeners.delete(listener);
    };
  }

  // ==================== Private Methods ====================
  private scheduleTokenRefresh(): void {
    if (this.refreshTimeout) {
      clearTimeout(this.refreshTimeout);
    }

    const tokens = this.getTokens();
    if (!tokens) return;

    const now = Date.now();
    const expiresIn = tokens.expires_at - now - this.tokenRefreshMargin * 1000;

    if (expiresIn > 0) {
      this.refreshTimeout = setTimeout(async () => {
        try {
          await this.refreshTokens();
        } catch (error) {
          console.error("Auto token refresh failed:", error);
        }
      }, expiresIn);
    }
  }

  private initializeFromStorage(): void {
    try {
      const tokens = this.getTokens();

      if (tokens?.access_token) {
        const isValid = this.validateToken(tokens);

        if (isValid) {
          const user = this.getStoredUser();
          this.setState({
            isAuthenticated: true,
            user: user,
          });

          if (this.autoRefreshToken) {
            this.scheduleTokenRefresh();
          }
        } else {
          this.clearAuth();
        }
      }
    } catch (error) {
      console.error("Failed to initialize auth from storage:", error);
      this.clearAuth();
    }
  }

  private validateToken(tokens: AuthTokens): boolean {
    const now = Date.now();
    return tokens.expires_at > now;
  }

  // ==================== Storage Methods ====================
  private saveTokens(tokens: AuthTokens): void {
    if (this.storage) {
      this.storage.setItem(STORAGE_KEYS.TOKENS, JSON.stringify(tokens));
    }
  }

  private getTokens(): AuthTokens | null {
    if (!this.storage) return null;

    try {
      const data = this.storage.getItem(STORAGE_KEYS.TOKENS);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  private saveUser(user: AuthUser): void {
    if (this.storage) {
      const storedUser = transformToStoredUser(user);
      this.storage.setItem(STORAGE_KEYS.USER, JSON.stringify(storedUser));
    }
  }

  private getStoredUser(): AuthUser | null {
    if (!this.storage) return null;

    try {
      const data = this.storage.getItem(STORAGE_KEYS.USER);
      if (!data) return null;

      const storedUser: StoredUser = JSON.parse(data);
      return transformFromStoredUser(storedUser);
    } catch {
      return null;
    }
  }

  private clearAuth(): void {
    if (this.storage) {
      this.storage.removeItem(STORAGE_KEYS.TOKENS);
      this.storage.removeItem(STORAGE_KEYS.USER);
      this.storage.removeItem(STORAGE_KEYS.SESSION);
    }

    if (this.refreshTimeout) {
      clearTimeout(this.refreshTimeout);
      this.refreshTimeout = null;
    }
  }

  // ==================== State Management ====================
  private setState(updates: Partial<AuthState>): void {
    this.state = { ...this.state, ...updates };
    this.notifyListeners();
  }

  private notifyListeners(): void {
    const state = this.getState();
    this.listeners.forEach((listener) => listener(state));
  }

  // ==================== Error Handling ====================
  private getErrorMessage(error: unknown): string {
    if (error instanceof APIError) {
      return error.message;
    }

    if (error instanceof Error) {
      return error.message;
    }

    return "An unknown error occurred";
  }

  private isUnauthorizedError(error: unknown): boolean {
    return error instanceof APIError && error.status === 401;
  }

  // ==================== Utility Methods ====================
  getClient(): Client {
    return this.client;
  }

  isTokenExpired(): boolean {
    const tokens = this.getTokens();
    if (!tokens) return true;

    return Date.now() >= tokens.expires_at;
  }

  getTokenExpiryTime(): number | null {
    const tokens = this.getTokens();
    return tokens?.expires_at || null;
  }

  // Cleanup method for component unmounting
  destroy(): void {
    if (this.refreshTimeout) {
      clearTimeout(this.refreshTimeout);
    }
    this.listeners.clear();
  }
}

// ==================== Singleton Instance ====================
let authInstance: AuthManager | null = null;

export function initializeAuth(config: AuthConfig): AuthManager {
  if (authInstance) {
    console.warn(
      "AuthManager already initialized. Returning existing instance.",
    );
    return authInstance;
  }

  authInstance = new AuthManager(config);
  return authInstance;
}

export function getAuth(): AuthManager {
  if (!authInstance) {
    throw new Error("AuthManager not initialized. Call initializeAuth first.");
  }
  return authInstance;
}

export function resetAuth(): void {
  if (authInstance) {
    authInstance.destroy();
    authInstance = null;
  }
}

// ==================== Default Export ====================
export default AuthManager;
