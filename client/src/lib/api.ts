import Client, { Local } from "@/generated/client";
import { customFetch } from "@/lib/fetch";

export async function createServerApi(): Promise<Client> {
  return new Client(Local, {
    requestInit: { credentials: "include" },
    fetcher: customFetch,
  });
}
