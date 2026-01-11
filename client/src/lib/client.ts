import Client, { Local } from "@/generated/client";

export function createApi() {
  return new Api();
}

class Api {
  private client: Client;

  constructor() {
    this.client = new Client(Local, {});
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
