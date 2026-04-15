import { Local } from "@/generated/client";

let isRefreshing = false;
let queue: (() => void)[] = [];

const waitForRefresh = () =>
  new Promise<void>((resolve) => queue.push(resolve));

const notifyQueue = () => {
  queue.forEach((cb) => cb());
  queue = [];
};

export const customFetch: typeof fetch = async (input, init = {}) => {
  const doRequest = async () => {
    const headers = new Headers(init.headers);

    return fetch(input, {
      ...init,
      headers,
      credentials: "include",
    });
  };

  const response = await doRequest();

  if (response.status !== 401) return response;

  // --- refresh logic ---
  if (!isRefreshing) {
    isRefreshing = true;

    try {
      const refreshRes = await fetch(Local + "/auth/refresh", {
        method: "POST",
        credentials: "include",
      });

      if (!refreshRes.ok) throw new Error("Refresh failed");

      notifyQueue();
    } catch (err) {
      notifyQueue();
      throw err;
    } finally {
      isRefreshing = false;
    }
  } else {
    await waitForRefresh();
  }

  return doRequest();
};
