import { PRIVATE_ROUTES } from "@/constants/routes";
import { createServerApi } from "@/lib/api";
import { setAuth } from "@/stores/(auth)/auth";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";

export const useSignInCredentials = () => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async ({
      email,
      password,
      twoFactorCode,
    }: {
      email: string;
      password: string;
      twoFactorCode?: string | "";
    }) => {
      const api = await createServerApi("private");

      return api.authentication.SignIn({
        email,
        password,
        two_factor_code: twoFactorCode || "",
      });
    },

    onSuccess: (data) => {
      setAuth({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: data.expires_at,
      });

      navigate(`${PRIVATE_ROUTES.ORGANIZATIONS}`, {
        replace: true,
      });
    },
  });
};
