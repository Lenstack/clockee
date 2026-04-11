/**
 * useSearchParam Hook
 *
 * Phase 8: URL search parameter management
 * Provides debounced search parameter handling for URL state
 *
 * TODO: Add server-side rendering support
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

export interface UseSearchParamOptions {
  /** URL parameter key for search */
  paramKey?: string;
  /** Debounce delay in milliseconds */
  debounce?: number;
}

/**
 * Hook return type
 */
export interface UseSearchParamReturn {
  /** Current search value (immediate) */
  searchValue: string;
  /** Debounced search value (for API calls) */
  debouncedValue: string;
  /** Update search value handler */
  onSearchValueChange: (value: string) => void;
  /** Clear search handler */
  clearSearch: () => void;
}

/**
 * Search parameter hook with debouncing
 *
 * @param options - Configuration options
 * @returns Search state and handlers
 *
 * TODO: Add option to skip URL update (local state only)
 */
export function useSearchParam({
  paramKey = "search",
  debounce = 400,
}: UseSearchParamOptions = {}): UseSearchParamReturn {
  const [searchParams, setSearchParams] = useSearchParams();
  const debouncedValue = searchParams.get(paramKey) ?? "";

  const [searchValue, setSearchValue] = useState<string>(() => debouncedValue);

  const latestRef = useRef<{
    paramKey: string;
    debounce: number;
    setSearchParams: typeof setSearchParams;
  }>({ paramKey, debounce, setSearchParams });

  useEffect(() => {
    latestRef.current.paramKey = paramKey;
    latestRef.current.debounce = debounce;
    latestRef.current.setSearchParams = setSearchParams;
  }, [paramKey, debounce, setSearchParams]);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onSearchValueChange = useCallback((value: string) => {
    setSearchValue(value);

    if (timerRef.current !== null) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      const { paramKey, setSearchParams } = latestRef.current;

      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(paramKey, value);
          else next.delete(paramKey);
          return next;
        },
        { replace: true },
      );
    }, latestRef.current.debounce);
  }, []);

  const clearSearch = useCallback(() => {
    setSearchValue("");
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete(paramKey);
        return next;
      },
      { replace: true },
    );
  }, [paramKey, setSearchParams]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  // Sync URL changes to local state
  useEffect(() => {
    setSearchValue(debouncedValue);
  }, [debouncedValue]);

  return {
    searchValue,
    onSearchValueChange,
    debouncedValue,
    clearSearch,
  } as const;
}
