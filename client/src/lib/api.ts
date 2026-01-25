import Client, { Environment, Local } from "@/generated/client";
import { cookies } from "next/headers";

const COOKIE_SETTINGS: Record<string, { name: string; expires: number }> = {
  access_token: { name: "cka", expires: 600 }, // 10 minutes
  refresh_token: { name: "ckr", expires: 1209600 }, // 14 days
  expires_at: { name: "ckx", expires: 600 }, // 10 minutes
};

export const getTokens = async (): Promise<{
  access_token: string | null;
  refresh_token: string | null;
  expires_at: number | null;
}> => {
  const cookieStore = await cookies();

  const access_token = cookieStore.get(
    COOKIE_SETTINGS.access_token.name,
  )?.value;
  const refresh_token = cookieStore.get(
    COOKIE_SETTINGS.refresh_token.name,
  )?.value;
  const expires_at = parseInt(
    cookieStore.get(COOKIE_SETTINGS.expires_at.name)?.value || "0",
  );

  if (!access_token || !refresh_token || !expires_at) {
    throw new Error("No tokens found");
  }

  return { access_token, refresh_token, expires_at };
};

export const setTokens = async (
  access_token: string,
  refresh_token: string,
  expires_at: number,
): Promise<void> => {
  const cookieStore = await cookies();
  await Promise.all([
    cookieStore.set(COOKIE_SETTINGS.access_token.name, access_token, {
      maxAge: COOKIE_SETTINGS.access_token.expires,
    }),
    cookieStore.set(COOKIE_SETTINGS.refresh_token.name, refresh_token, {
      maxAge: COOKIE_SETTINGS.refresh_token.expires,
    }),
    cookieStore.set(COOKIE_SETTINGS.expires_at.name, expires_at.toString(), {
      maxAge: COOKIE_SETTINGS.expires_at.expires,
    }),
  ]);
};

export const clearTokens = async (): Promise<void> => {
  const cookieStore = await cookies();
  await Promise.all([
    cookieStore.delete(COOKIE_SETTINGS.access_token.name),
    cookieStore.delete(COOKIE_SETTINGS.refresh_token.name),
    cookieStore.delete(COOKIE_SETTINGS.expires_at.name),
  ]);
};

const getBaseUrl = (): string => {
  return process.env.NODE_ENV === "development"
    ? Local
    : Environment("staging");
};

export const create = async (
  mode: "public" | "private" = "public",
): Promise<Client> => {
  const baseUrl = getBaseUrl();

  if (mode === "public") return new Client(baseUrl, {});

  return new Client(baseUrl, {
    auth: "access_token",
  });
};
