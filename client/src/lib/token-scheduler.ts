/**
 * Token Scheduler
 *
 * Proactively refreshes the access token before it expires.
 * Schedules a refresh at (expires_at - REFRESH_BUFFER_MS).
 *
 * Safety rules:
 *   - If expires_at is already past or within buffer → do NOT refresh
 *     immediately. The boot sequence already handled that case.
 *     Schedule nothing and let the next natural expiry trigger a refresh.
 *   - Minimum delay of MIN_DELAY_MS prevents accidental tight loops.
 *   - Only one timer runs at a time.
 */

const REFRESH_BUFFER_MS = 60 * 1000; // refresh 60s before expiry
const MIN_DELAY_MS = 10 * 1000; // never fire sooner than 10s

let timer: ReturnType<typeof setTimeout> | null = null;

export function scheduleRefresh(
  expiresAt: string,
  onRefresh: () => Promise<string | null>,
): void {
  cancelRefresh();

  const expiresMs = new Date(expiresAt).getTime();
  const delay = expiresMs - Date.now() - REFRESH_BUFFER_MS;

  // Already expired or expiring too soon — boot already handled the refresh.
  // Don't schedule anything; the next proactive refresh will come from
  // the onRefresh callback returning a fresh expires_at.
  if (delay < MIN_DELAY_MS) return;

  timer = setTimeout(async () => {
    const nextExpiresAt = await onRefresh();
    if (nextExpiresAt) scheduleRefresh(nextExpiresAt, onRefresh);
  }, delay);
}

export function cancelRefresh(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}
