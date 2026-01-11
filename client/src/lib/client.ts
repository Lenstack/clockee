import Client, { Local } from "@/generated/client";

export function createApi() {
  return new Client(Local, {});
}
