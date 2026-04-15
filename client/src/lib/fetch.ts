import { Local } from "@/generated/client";

let isRefreshing = false;
let refreshQueue: ((err?: Error) => void)[] = [];

const waitForRefresh = () =>
  new Promise<void>((resolve, reject) =>
    refreshQueue.push((err) => (err ? reject(err) : resolve())),
  );

const notifyRefreshComplete = (err?: Error) => {
  refreshQueue.forEach((settle) => settle(err));
  refreshQueue = [];
};

export const customFetch: typeof fetch = async (input, init = {}) => {
  const doRequest = async () =>
    fetch(input, {
      ...init,
      headers: new Headers(init.headers),
      credentials: "include",
    });

  const response = await doRequest();
  if (response.status !== 401) return response;

  if (!isRefreshing) {
    isRefreshing = true;
    try {
      const refreshRes = await fetch(Local + "/auth/refresh", {
        method: "POST",
        credentials: "include",
      });

      if (!refreshRes.ok) throw new Error("Token refresh failed");

      notifyRefreshComplete();
      return doRequest();
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Token refresh failed");
      notifyRefreshComplete(error);
      throw error;
    } finally {
      isRefreshing = false;
    }
  } else {
    // Will throw if refresh failed, preventing a pointless retry
    await waitForRefresh();
    return doRequest();
  }
};
