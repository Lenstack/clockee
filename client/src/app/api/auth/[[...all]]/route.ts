import { auth, toAuthHandler } from "@/lib/auth";

export const { GET, POST, DELETE } = toAuthHandler(auth);
