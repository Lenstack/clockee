import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "react-router";

// ─── Types ────────────────────────────────────────────────────────────────────

interface UseTabParamOptions {
  /** URL query parameter key. @default "tab" */
  paramKey?: string;
  /** Fallback tab when the param is absent from the URL. */
  defaultTab: string;
  /** Use `history.replace` instead of `history.push`. @default true */
  replace?: boolean;
}

interface UseTabParamReturn {
  /** The active tab value (from URL or default). */
  tabValue: string;
  /** Navigate to a different tab by updating the URL param. */
  onTabValueChange: (value: string) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_PARAM_KEY = "tab";

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Syncs a tab selection to a URL query parameter.
 *
 * - `tabValue`          → active tab (URL param → fallback to `defaultTab`)
 * - `onTabValueChange`  → call on tab change; updates the URL immediately
 */
export function useTabParam({
  paramKey = DEFAULT_PARAM_KEY,
  defaultTab,
  replace = true,
}: UseTabParamOptions): UseTabParamReturn {
  const [searchParams, setSearchParams] = useSearchParams();

  const tabValue = searchParams.get(paramKey) ?? defaultTab;

  // Stable ref bag — synced in an effect to satisfy React's render-purity rules
  const stableRef = useRef({ paramKey, replace, setSearchParams });
  useEffect(() => {
    stableRef.current.paramKey = paramKey;
    stableRef.current.replace = replace;
    stableRef.current.setSearchParams = setSearchParams;
  });

  const onTabValueChange = useCallback((value: string) => {
    const { paramKey, replace, setSearchParams } = stableRef.current;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(paramKey, value);
        return next;
      },
      { replace },
    );
  }, []);

  return { tabValue, onTabValueChange };
}
