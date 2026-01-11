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

  constructor() {
    this.client = new Client(Local, {
      auth: "",
    });
  }

  async signIn(
    request: dto.SignInRequest,
  ): Promise<ApiResponse<dto.SignInResponse>> {
    try {
      const response = await this.client.authentication.SignIn(request);
      return {
        code: 200,
        message: "sign in has been successful",
        data: response,
      };
    } catch (error) {
      return {
        code: 400,
        message: "sign in failed",
        data: undefined,
      };
    }
  }

  async signOut() {
    try {
      await this.client.authentication.SignOut({
        access_token: "",
        refresh_token: "",
      });
      return {
        code: 200,
        message: "sign out has been successful",
        data: undefined,
      };
    } catch (error) {
      return {
        code: 400,
        message: "sign out failed",
        data: undefined,
      };
    }
  }

  async magicLinkVerify(
    request: dto.MagicLinkVerifyRequest,
  ): Promise<ApiResponse<dto.MagicLinkVerifyResponse>> {
    try {
      const response =
        await this.client.authentication.MagicLinkVerify(request);
      return {
        code: 200,
        message: "magic link verification has been successful",
        data: response,
      };
    } catch (error) {
      return {
        code: 400,
        message: "magic link verification failed",
        data: undefined,
      };
    }
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ): Promise<ApiResponse<dto.SignInSocialCallbackResponse>> {
    try {
      const response = await this.client.authentication.SignInSocialCallback(
        provider,
        request,
      );
      return {
        code: 200,
        message: "sign in social callback has been successful",
        data: response,
      };
    } catch (error) {
      return {
        code: 400,
        message: "sign in social callback failed",
        data: undefined,
      };
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      return true;
    } catch (error) {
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
