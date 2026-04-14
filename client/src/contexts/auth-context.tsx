/**
 * Auth Provider
 *
 * Boot sequence:
 *   1. getMe()        — happy path, session cookie is fresh
 *   2. refreshToken() — access token expired, rotate once silently
 *   3. getMe() retry  — fetch user with the new cookie
 *   4. clear session  — both tokens dead, user must log in
 *
 * After a successful boot, schedules a proactive silent refresh
 * at (session.expires_at - 60s) so the token is always rotated
 * before it expires — no 401s, no flashes, no errors ever.
 *
 * The auth-fetcher also checks $tokenExpiresAt before every API
 * request and refreshes proactively if the token is about to
 * expire — this is the per-request safety net on top of the
 * scheduled refresh.
 *
 * Module-level `initialized` flag prevents React StrictMode from
 * firing the boot sequence twice and breaking token rotation.
 */

import { useEffect, useState } from "react";
import { getMe, refreshToken } from "@/services/auth.service";
import {
  $user,
  $session,
  $isLoading,
  $tokenExpiresAt,
} from "@/stores/auth.store";
import { scheduleRefresh, cancelRefresh } from "@/lib/token-scheduler";

let initialized = false;

// ---------------------------------------------------------------------------
// Silent background refresh — called by the scheduler on a timer
// Returns the next expires_at so the scheduler can reschedule itself,
// or null if the session is dead (scheduler stops).
// ---------------------------------------------------------------------------

async function silentRefresh(): Promise<string | null> {
  try {
    await refreshToken();
    const { user, session } = await getMe();

    $user.set(user);
    $session.set(session);
    $tokenExpiresAt.set(session?.expires_at ?? null);

    return session?.expires_at ?? null;
  } catch {
    // Refresh token is dead — clear session, let guard redirect

    $user.set(null);
    $session.set(null);
    $tokenExpiresAt.set(null);
    $isLoading.set(false);

    cancelRefresh();
    return null;
  }
}

// ---------------------------------------------------------------------------
// Boot — runs once per page load
// ---------------------------------------------------------------------------

async function initializeAuth(): Promise<void> {
  if (initialized) return;
  initialized = true;

  try {
    // Step 1 — try /me with the current cookie
    const { user, session } = await getMe();

    $user.set(user);
    $session.set(session);
    $tokenExpiresAt.set(session?.expires_at ?? null);

    // Schedule proactive refresh before the session expires
    if (session?.expires_at) {
      scheduleRefresh(session.expires_at, silentRefresh);
    }
  } catch {
    // Step 2 — access token expired, rotate it once
    try {
      await refreshToken();

      // Step 3 — fetch user with the new cookie
      const { user, session } = await getMe();

      $user.set(user);
      $session.set(session);
      $tokenExpiresAt.set(session?.expires_at ?? null);

      if (session?.expires_at) {
        scheduleRefresh(session.expires_at, silentRefresh);
      }
    } catch {
      // Step 4 — both tokens dead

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

    // Cancel the refresh timer when the app unmounts
    return () => cancelRefresh();
  }, []);

  if (!ready) return null;

  return <>{children}</>;
}
