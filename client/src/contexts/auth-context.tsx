import { useEffect, useState } from "react";
import { getMe, refreshToken } from "@/services/auth.service";
import { useQueryClient } from "@tanstack/react-query";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await queryClient.fetchQuery({ queryKey: ["me"], queryFn: getMe });
      } catch {
        try {
          await refreshToken();
          await queryClient.fetchQuery({ queryKey: ["me"], queryFn: getMe });
        } catch {
          // User is unauthenticated — no action needed
        }
      }

      if (!cancelled) setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  if (!ready) return null;
  return <>{children}</>;
}
