/**
 * useTabParam Hook
 * 
 * Phase 8: URL tab parameter management
 * Provides typed tab selection via URL search params
 * 
 * TODO: Add validation for allowed tab values
 */

import { useCallback } from "react";
import { useSearchParams } from "react-router";

export interface UseTabParamOptions<T extends string> {
  /** URL parameter key for tab */
  paramKey?: string;
  /** Default tab value if none in URL */
  defaultValue?: T;
  /** Allowed tab values for validation */
  allowedTabs?: readonly T[];
}

/**
 * Hook return type
 */
export interface UseTabParamReturn<T extends string> {
  /** Current active tab */
  activeTab: T;
  /** Change active tab handler */
  setActiveTab: (tab: T) => void;
  /** Whether current tab is valid */
  isValid: boolean;
}

/**
 * Tab parameter hook for URL-based tab state
 * 
 * @param options - Configuration options with typed tabs
 * @returns Tab state and setter
 * 
 * TODO: Add transition animations between tabs
 */
export function useTabParam<T extends string>({
  paramKey = "tab",
  defaultValue,
  allowedTabs,
}: UseTabParamOptions<T> = {}): UseTabParamReturn<T> {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlTab = searchParams.get(paramKey);
  
  // Validate tab against allowed values
  const isValid = !allowedTabs || !urlTab || allowedTabs.includes(urlTab as T);
  const activeTab = (isValid && urlTab ? urlTab : defaultValue) as T;

  const setActiveTab = useCallback(
    (tab: T) => {
      // Optional: Validate tab before setting
      if (allowedTabs && !allowedTabs.includes(tab)) {
        console.warn(`Invalid tab value: ${tab}`);
        return;
      }

      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set(paramKey, tab);
          return next;
        },
        { replace: true },
      );
    },
    [paramKey, setSearchParams, allowedTabs],
  );

  return { activeTab, setActiveTab, isValid } as const;
}
