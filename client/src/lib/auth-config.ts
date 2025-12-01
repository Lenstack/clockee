import { initializeAuth } from "@/lib/auth";
import { Local } from "@/generated/client";

export const auth = initializeAuth({
  baseURL: Local,

  autoRefreshToken: true,
  onAuthStateChange: (state) => {
    console.log("Auth state changed:", state);
  },
});
