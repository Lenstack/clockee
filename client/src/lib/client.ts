import Client, { Local } from "@/generated/client";

export const Auth = (accessToken: string) => {
  return new Client(Local, {
    auth: accessToken,
  });
};
