import { createAuth } from "@/lib/auth/manager";

// Initialize auth singleton
export const { manager: auth, actions: authActions } = createAuth({
  sessionPassword: process.env.SESSION_SECRET!,
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  cookieName: "clockee_session", // Customize as needed
});
