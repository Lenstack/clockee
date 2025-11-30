import { createAuth } from "@/lib/auth";

// Initialize auth once - this is your single source of truth
export const { manager: auth, actions: authActions } = createAuth({
  sessionPassword: process.env.SESSION_SECRET!,
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  cookieName: "clockee_session", // Optional: customize cookie name
});
