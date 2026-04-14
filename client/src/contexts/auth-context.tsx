/**
 * Auth Provider
 *
 * Initializes session on mount using the Encore-generated client.
 * Boot sequence:
 *   1. getMe()         — happy path, cookie is fresh
 *   2. refreshToken()  — access token expired, rotate silently
 *   3. getMe() retry   — confirm new cookie works
 *   4. clearUser()     — both tokens dead, user must log in
 *
 * Renders null until the session is resolved so guards never
 * flash a redirect before auth state is known.
 */

import { useEffect, useState } from "react";
import { getMe, refreshToken } from "@/services/auth.service";
import { $user, $isLoading } from "@/stores/auth.store";

async function initializeAuth(): Promise<void> {
  try {
    const { user } = await getMe();
    $user.set(user);
  } catch {
    try {
      await refreshToken({});
      const { user } = await getMe();
      $user.set(user);
    } catch {
      $user.set(null);
    }
  } finally {
    $isLoading.set(false);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initializeAuth().finally(() => setReady(true));
  }, []);

  if (!ready) return null;

  return <>{children}</>;
}
