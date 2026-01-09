import Client, { Local } from "@/generated/client";

export const Auth = new Client(Local, {
  fetcher: async (input, init) => {
    const response = await fetch(input, {
      ...init,
      credentials: "include",
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response;
  },
});
