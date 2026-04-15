import { useEffect, useState } from "react";
import { getMe, refreshToken } from "@/services/auth.service";
import { $isLoading, applyAuthResult, clearAuth } from "@/stores/auth.store";

let initPromise: Promise<void> | null = null;

async function initializeAuth(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      applyAuthResult(await getMe());
    } catch {
      try {
        await refreshToken();
        applyAuthResult(await getMe());
      } catch {
        clearAuth();
      }
    } finally {
      $isLoading.set(false);
    }
  })();

  return initPromise;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initializeAuth().finally(() => setReady(true));
  }, []);

  if (!ready) return null;
  return <>{children}</>;
}
