/**
 * Token Scheduler
 *
 * Proactively refreshes the access token before it expires.
 * Schedules a refresh at (expires_at - REFRESH_BUFFER_MS) so the user
 * never hits a 401 and never sees a flash or error.
 *
 * Only one timer runs at a time — rescheduling cancels the previous one.
 */

const REFRESH_BUFFER_MS = 60 * 1000; // refresh 60s before expiry

let timer: ReturnType<typeof setTimeout> | null = null;

/**
 * Schedule a proactive token refresh based on session expires_at.
 * Pass the onRefresh callback — it should call refreshToken() + getMe()
 * and return the new expires_at string, or null if the session is dead.
 */
export function scheduleRefresh(
  expiresAt: string,
  onRefresh: () => Promise<string | null>,
): void {
  cancelRefresh();

  const expiresMs = new Date(expiresAt).getTime();
  const nowMs = Date.now();
  const delay = expiresMs - nowMs - REFRESH_BUFFER_MS;

  if (delay <= 0) {
    // Already expired or expiring imminently — refresh right now
    onRefresh().then((nextExpiresAt) => {
      if (nextExpiresAt) scheduleRefresh(nextExpiresAt, onRefresh);
    });
    return;
  }

  timer = setTimeout(async () => {
    const nextExpiresAt = await onRefresh();
    if (nextExpiresAt) scheduleRefresh(nextExpiresAt, onRefresh);
  }, delay);
}

/**
 * Cancel any pending refresh timer.
 * Call on sign-out to prevent a refresh after the session is cleared.
 */
export function cancelRefresh(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}
