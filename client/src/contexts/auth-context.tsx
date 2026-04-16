import { useEffect, useState } from "react";
import { getMe, refreshToken } from "@/services/auth.service";
import { useQueryClient } from "@tanstack/react-query";
import { PUBLIC_ROUTES } from "@/constants/routes";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const ensureMe = async (): Promise<void> => {
      try {
        const data = await queryClient.fetchQuery({
          queryKey: ["me"],
          queryFn: getMe,
        });
        if (!cancelled) {
          queryClient.setQueryData(["me"], data);
        }
        return;
      } catch (error) {
        if (error?.code !== "Unauthenticated") {
          console.error("Auth: failed to fetch user data", error);
          return;
        }

        try {
          await refreshToken();
          const data = await queryClient.fetchQuery({
            queryKey: ["me"],
            queryFn: getMe,
          });
          if (!cancelled) {
            queryClient.setQueryData(["me"], data);
          }
        } catch (refreshError) {
          console.error("Auth: refresh failed; redirecting", refreshError);
          if (!cancelled) {
            queryClient.resetQueries({ queryKey: ["me"] });
            queryClient.setQueryData(["me"], null);
            window.location.href = PUBLIC_ROUTES.SIGN_IN;
          }
        }
      }
    };

    (async () => {
      await ensureMe();
      if (!cancelled) setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  if (!ready) return null;
  return <>{children}</>;
}
