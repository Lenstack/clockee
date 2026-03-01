import Client, { Local } from "@/generated/client";
import { $auth, setAuth, clearAuth } from "@/stores/(auth)/auth";

let refreshPromise: Promise<void> | null = null;

function isExpired(expiresAt: number) {
  return Date.now() / 1000 >= expiresAt - 30;
}

async function refreshAccessToken() {
  const auth = $auth.get();
  if (!auth) throw new Error("No auth state");

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const api = new Client(Local, {});
        const res = await api.authentication.RefreshToken({
          refresh_token: auth.refreshToken,
        });

        setAuth({
          accessToken: res.access_token,
          refreshToken: res.refresh_token,
          expiresAt: res.expires_at,
        });
      } catch (e) {
        clearAuth();
        throw e;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  await refreshPromise;
}

export async function createServerApi(
  mode: "public" | "private" = "public",
): Promise<Client> {
  if (mode === "public") {
    return new Client(Local, {});
  }

  const auth = $auth.get();
  if (!auth) {
    throw new Error("Private API requested without auth");
  }

  if (isExpired(auth.expiresAt)) {
    await refreshAccessToken();
  }

  const updatedAuth = $auth.get();
  if (!updatedAuth) {
    throw new Error("Auth lost during refresh");
  }

  return new Client(Local, {
    auth: updatedAuth.accessToken,
  });
}
