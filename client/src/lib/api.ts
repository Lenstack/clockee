import Client, { Environment, Local } from "@/generated/client";

const COOKIES_CONFIG: Record<string, { name: string; expires: number }> = {
  access_token: { name: "cka", expires: 600 }, // 10 minutes
  refresh_token: { name: "ckr", expires: 1209600 }, // 14 days
  expires_at: { name: "ckx", expires: 600 }, // 10 minutes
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
