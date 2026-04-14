/**
 * Auth Provider
 *
 * Initializes session once on mount.
 * A module-level flag prevents double invocation from React StrictMode
 * which would call refreshToken twice and break token rotation.
 *
 * Boot sequence:
 *   1. getMe()        — happy path, cookie is fresh → set user
 *   2. refreshToken() — access token expired, rotate once
 *   3. getMe()        — fetch user with the new cookie
 *   4. clear session  — both tokens dead, redirect to sign-in
 */

import { useEffect, useState } from "react";
import { getMe, refreshToken } from "@/services/auth.service";
import { $user, $session, $isLoading } from "@/stores/auth.store";

// Module-level flag — survives StrictMode's double mount/unmount cycle.
// Ensures refreshToken is never called more than once per page load.
let initialized = false;

async function initializeAuth(): Promise<void> {
  if (initialized) return;
  initialized = true;

  try {
    const { user, session } = await getMe();
    $user.set(user);
    $session.set(session);
  } catch {
    try {
      await refreshToken({});
      const { user, session } = await getMe();
      $user.set(user);
      $session.set(session);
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
