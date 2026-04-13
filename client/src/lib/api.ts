import Client, { Local } from "@/generated/client";

export async function createServerApi(): Promise<Client> {
  return new Client(Local, { requestInit: { credentials: "include" } });
}
