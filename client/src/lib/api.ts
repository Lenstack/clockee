import Client, { Local } from "@/generated/client";
import { createCustomFetcher } from "./fetcher";

export async function createServerApi(): Promise<Client> {
  const fetcher = createCustomFetcher(Local);
  return new Client(Local, {
    requestInit: { credentials: "include" },
    fetcher: fetcher,
  });
}
