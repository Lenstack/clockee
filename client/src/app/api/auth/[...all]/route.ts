import { useAuthHandler } from "@/lib/auth";

export const { GET, POST, PUT, DELETE, PATCH } = useAuthHandler();
