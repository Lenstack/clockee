import { useEffect, useState } from "react";
import { getMe, refreshToken } from "@/services/auth.service";
import {
  $user,
  $session,
  $isLoading,
  $tokenExpiresAt,
} from "@/stores/auth.store";

let initialized = false;

// ---------------------------------------------------------------------------
// Boot — runs once per page load
// ---------------------------------------------------------------------------

async function initializeAuth(): Promise<void> {
  if (initialized) return;
  initialized = true;

  try {
    const { user, session } = await getMe();

    $user.set(user);
    $session.set(session);
    $tokenExpiresAt.set(session?.expires_at ?? null);
  } catch {
    try {
      await refreshToken();

      const { user, session } = await getMe();

      $user.set(user);
      $session.set(session);
      $tokenExpiresAt.set(session?.expires_at ?? null);
    } catch {
      $user.set(null);
      $session.set(null);
      $tokenExpiresAt.set(null);
    }
  } finally {
    $isLoading.set(false);
  }
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initializeAuth().finally(() => setReady(true));
  }, []);

  if (!ready) return null;

  return <>{children}</>;
}
