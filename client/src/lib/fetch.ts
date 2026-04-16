import Client, { Local } from "@/generated/client";
import { applyAuthResult, clearAuth } from "@/stores/auth.store";

type RefreshOutcome = "success" | "failure";

let refreshPromise: Promise<RefreshOutcome> | null = null;

const publicClient = new Client(Local, {
  requestInit: { credentials: "include" },
});

async function attemptTokenRefresh(): Promise<RefreshOutcome> {
  // Deduplicate: all concurrent 401s await the same single refresh
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async (): Promise<RefreshOutcome> => {
    try {
      const res = await publicClient.authentication.RefreshToken();
      if (!res.Session) return "failure";
      try {
        applyAuthResult(await publicClient.authentication.Me());
      } catch {
        // Me failed but refresh worked — still count as success
      }
      return "success";
    } catch {
      return "failure";
    } finally {
      // Always clear so next expiry triggers a fresh attempt
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function handleSessionExpired(): never {
  clearAuth();
  // Centralised redirect — swap for your router's navigate() if preferred

  // Throw so any in-flight awaiter gets a rejection, not a stale response
  throw new Error("Session expired");
}

export const customFetch: typeof fetch = async (input, init = {}) => {
  const doRequest = () =>
    fetch(input, {
      ...init,
      headers: new Headers(init.headers),
      credentials: "include",
    });

  const response = await doRequest();
  if (response.status !== 401) return response;

  const outcome = await attemptTokenRefresh();

  if (outcome === "failure") {
    handleSessionExpired(); // never returns
  }

  // Refresh succeeded — retry the original request once
  const retried = await doRequest();

  // If still 401 after a fresh token, the session is truly gone
  if (retried.status === 401) {
    handleSessionExpired();
  }

  return retried;
};
