import { cookies } from "next/headers";
import { Auth } from "@/lib/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";

/* Constants */
export const TOKEN_CONFIG = {
  ACCESS_TOKEN: {
    name: "access_token",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  REFRESH_TOKEN: {
    name: "refresh_token",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  },
} as const;

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};

export const HTTP_STATUS = {
  OK: 200,
  UNAUTHORIZED: 401,
} as const;

/* Cookie Manager */
export class CookieManager {
  private static async getCookieStore() {
    return await cookies();
  }

  static async getToken(
    tokenType: keyof typeof TOKEN_CONFIG,
  ): Promise<string | undefined> {
    const store = await this.getCookieStore();
    return store.get(TOKEN_CONFIG[tokenType].name)?.value;
  }

  static async setToken(
    tokenType: keyof typeof TOKEN_CONFIG,
    value: string,
  ): Promise<void> {
    const store = await this.getCookieStore();
    const config = TOKEN_CONFIG[tokenType];

    store.set(config.name, value, {
      ...COOKIE_OPTIONS,
      maxAge: config.maxAge,
    });
  }

  static async deleteToken(
    tokenType: keyof typeof TOKEN_CONFIG,
  ): Promise<void> {
    const store = await this.getCookieStore();
    store.delete(TOKEN_CONFIG[tokenType].name);
  }

  static async saveTokens(
    accessToken: string,
    refreshToken: string,
  ): Promise<void> {
    await Promise.all([
      this.setToken("ACCESS_TOKEN", accessToken),
      this.setToken("REFRESH_TOKEN", refreshToken),
    ]);
  }

  static async clearTokens(): Promise<void> {
    await Promise.all([
      this.deleteToken("ACCESS_TOKEN"),
      this.deleteToken("REFRESH_TOKEN"),
    ]);
  }
}

/* Auth Client Manager */
export class AuthClient {
  static async getClient(): Promise<ReturnType<typeof Auth>> {
    const accessToken = await CookieManager.getToken("ACCESS_TOKEN");
    return Auth(accessToken || "");
  }

  static getClientWithToken(token: string): ReturnType<typeof Auth> {
    return Auth(token);
  }
}

/* Token Refresher */
export class TokenRefresher {
  private static isUnauthorizedError(error: any): boolean {
    return (
      error?.status === HTTP_STATUS.UNAUTHORIZED ||
      error?.code === HTTP_STATUS.UNAUTHORIZED ||
      error?.response?.status === HTTP_STATUS.UNAUTHORIZED
    );
  }

  static async refreshAccessToken(): Promise<string | null> {
    try {
      const refreshToken = await CookieManager.getToken("REFRESH_TOKEN");

      if (!refreshToken) {
        console.log("No refresh token found");
        return null;
      }

      const auth = AuthClient.getClientWithToken("");
      const response = await auth.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      if (response.code === HTTP_STATUS.OK && response.access_token) {
        await CookieManager.setToken("ACCESS_TOKEN", response.access_token);

        if (response.refresh_token) {
          await CookieManager.setToken("REFRESH_TOKEN", response.refresh_token);
        }

        return response.access_token;
      }

      return null;
    } catch (error) {
      console.error("Error refreshing token:", error);
      return null;
    }
  }

  static async executeWithRefresh<T>(
    action: (auth: ReturnType<typeof Auth>) => Promise<T>,
  ): Promise<T> {
    try {
      const auth = await AuthClient.getClient();
      return await action(auth);
    } catch (error: any) {
      if (!this.isUnauthorizedError(error)) {
        throw error;
      }

      console.log("Token expired, attempting refresh...");
      const newToken = await this.refreshAccessToken();

      if (!newToken) {
        console.log("Refresh failed, redirecting to login...");
        await CookieManager.clearTokens();
        redirect(PUBLIC_ROUTES.SIGN_IN);
      }

      console.log("Token refreshed successfully, retrying action...");
      const auth = AuthClient.getClientWithToken(newToken);
      return await action(auth);
    }
  }
}

/* Response Handler */
export class AuthResponseHandler {
  static async handleAuthResponse<
    T extends { code: number; access_token: string; refresh_token: string },
  >(response: T): Promise<T> {
    if (response.code === HTTP_STATUS.OK) {
      await CookieManager.saveTokens(
        response.access_token,
        response.refresh_token,
      );
    }
    return response;
  }
}
