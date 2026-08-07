import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

// ─── Types ────────────────────────────────────────────────────────────────────

interface UseSearchParamOptions {
  /** URL query parameter key. @default "search" */
  paramKey?: string;
  /** Debounce delay in milliseconds. @default 400 */
  debounceMs?: number;
}

interface UseSearchParamReturn {
  /** The current (optimistic) input value. */
  searchValue: string;
  /** The URL-committed (debounced) value. */
  debouncedValue: string;
  /** Update the search value and schedule a URL sync. */
  onSearchValueChange: (value: string) => void;
  /** Immediately flush any pending debounce to the URL. */
  flush: () => void;
  /** Cancel any pending debounce without updating the URL. */
  cancel: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_PARAM_KEY = "search";
const DEFAULT_DEBOUNCE_MS = 400;

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Syncs a search input to a URL query parameter with debouncing.
 *
 * - `searchValue`       → optimistic local state (instant feedback)
 * - `debouncedValue`    → URL-committed value (source of truth for queries)
 * - `onSearchValueChange` → call on every input change
 * - `flush`             → commit immediately (e.g. on form submit)
 * - `cancel`            → discard pending sync (e.g. on modal close)
 */
export function useSearchParam({
  paramKey = DEFAULT_PARAM_KEY,
  debounceMs = DEFAULT_DEBOUNCE_MS,
}: UseSearchParamOptions = {}): UseSearchParamReturn {
  const [searchParams, setSearchParams] = useSearchParams();

  const debouncedValue = searchParams.get(paramKey) ?? "";

  const [searchValue, setSearchValue] = useState(debouncedValue);

  // Stable ref bag — avoids stale closures without rebuilding callbacks
  const stableRef = useRef({ paramKey, debounceMs, setSearchParams });
  useEffect(() => {
    stableRef.current.paramKey = paramKey;
    stableRef.current.debounceMs = debounceMs;
    stableRef.current.setSearchParams = setSearchParams;
  });

  const pendingValueRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Helpers ──────────────────────────────────────────────────────────────

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const commitToUrl = useCallback((value: string) => {
    const { paramKey, setSearchParams } = stableRef.current;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(paramKey, value);
        else next.delete(paramKey);
        return next;
      },
      { replace: true },
    );
    pendingValueRef.current = null;
  }, []);

  // ── Public API ───────────────────────────────────────────────────────────

  const onSearchValueChange = useCallback(
    (value: string) => {
      setSearchValue(value);
      pendingValueRef.current = value;
      clearTimer();
      timerRef.current = setTimeout(
        () => commitToUrl(value),
        stableRef.current.debounceMs,
      );
    },
    [clearTimer, commitToUrl],
  );

  const flush = useCallback(() => {
    clearTimer();
    if (pendingValueRef.current !== null) {
      commitToUrl(pendingValueRef.current);
    }
  }, [clearTimer, commitToUrl]);

  const cancel = useCallback(() => {
    clearTimer();
    pendingValueRef.current = null;
  }, [clearTimer]);

  // ── Cleanup ──────────────────────────────────────────────────────────────

  useEffect(() => cancel, [cancel]);

  return { searchValue, debouncedValue, onSearchValueChange, flush, cancel };
}
