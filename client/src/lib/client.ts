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
