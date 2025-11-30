// app/api/auth/route.ts
import { auth, toAuthHandler } from "@/lib/auth";

export const { GET, POST } = toAuthHandler(auth);
