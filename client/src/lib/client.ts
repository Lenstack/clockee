import Client, { Local } from "@/generated/client";

export const Auth = new Client(Local, {
  requestInit: {
    credentials: "include",
  },
});
