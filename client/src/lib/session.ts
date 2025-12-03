import { dto } from "@/generated/client";
import { getIronSession, SessionOptions } from "iron-session";

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME!,
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "strict",
    maxAge: 60 * 60 * 24, // 24 hours
    path: "/",
    domain: process.env.APP_DOMAIN,
  },
};

export type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  organizationId?: string;
  sessionVersion?: number;
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
};

const ME_CACHE_TTL = 10 * 1000; // 10 seconds
const TOKEN_EXPIRY_TOLERANCE = 5 * 1000; // 5 seconds

export const getSession = async () => {
  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), sessionOptions);
};
