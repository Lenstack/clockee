import { PUBLIC_ROUTES } from "@/constants/routes";
import Client from "@/generated/client";

let isRefreshing = false;
let refreshSubscribers: Array<() => void> = [];

function subscribeTokenRefresh(cb: () => void) {
  refreshSubscribers.push(cb);
}

function onTokenRefreshed() {
  refreshSubscribers.forEach((cb) => cb());
  refreshSubscribers = [];
}

function onRefreshFailed() {
  refreshSubscribers = [];
}

// Uses the generated client's own RefreshToken method so the request goes
// through the same BaseURL and credentials config as every other call.
async function refreshViaGeneratedClient(baseURL: string): Promise<void> {
  // Minimal client just for the refresh call — no custom fetcher so it
  // uses native fetch directly and cannot recurse into this interceptor.
  const refreshClient = new Client(baseURL, {
    requestInit: { credentials: "include" },
  });

  const result = await refreshClient.authentication.RefreshToken();

  if (result.code !== 200) {
    throw new Error(`RefreshToken failed: ${result.message}`);
  }
  // The server sets the new session cookie in the Set-Cookie header.
  // Nothing to store client-side.
}

export function createCustomFetcher(baseURL: string) {
  return async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    // All requests carry cookies automatically via credentials: "include"
    const response = await fetch(input, {
      ...init,
      credentials: "include",
    });

    // Happy path
    if (response.status !== 401) {
      return response;
    }

    // Another refresh is already in flight — queue this request behind it
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        subscribeTokenRefresh(async () => {
          try {
            resolve(await fetch(input, { ...init, credentials: "include" }));
          } catch (err) {
            reject(err);
          }
        });
      });
    }

    // This request owns the refresh cycle
    isRefreshing = true;

    try {
      await refreshViaGeneratedClient(baseURL);
      onTokenRefreshed();

      // Retry the original request — new session cookie is now set
      return await fetch(input, { ...init, credentials: "include" });
    } catch (refreshError) {
      onRefreshFailed();

      if (typeof window !== "undefined") {
        window.location.href = PUBLIC_ROUTES.SIGN_IN;
      }

      throw refreshError;
    } finally {
      isRefreshing = false;
    }
  };
}
