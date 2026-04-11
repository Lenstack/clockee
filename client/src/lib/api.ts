import Client, { Local } from "@/generated/client";

export type ApiMode = "public" | "private";

export async function createServerApi(
  mode: ApiMode = "public",
): Promise<Client> {
  if (mode === "public") {
    return new Client(Local, {});
  }

  return new Client(Local, {
    requestInit: {
      headers: {
        credentials: "include",
      },
    },
  });
}
