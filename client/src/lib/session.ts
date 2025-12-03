import { getIronSession, SessionOptions } from "iron-session";

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME!,
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24,
  },
};

export type SessionData = {
  userId: number;
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: number;
};

export const getSession = async () => {
  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), sessionOptions);
};
