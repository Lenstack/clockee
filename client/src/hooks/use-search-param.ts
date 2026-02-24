import { useSearchParams } from "react-router";
import { useCallback, useEffect, useRef, useState } from "react";

interface UseSearchParamOptions {
  paramKey?: string;
  debounce?: number;
}

export function useSearchParam({
  paramKey = "search",
  debounce = 300,
}: UseSearchParamOptions = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchValue = searchParams.get(paramKey) ?? "";

  const [debouncedValue, setDebouncedValue] = useState(searchValue);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onSearchValueChange = useCallback(
    (value: string) => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);

      debounceTimer.current = setTimeout(() => {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (value) {
              next.set(paramKey, value);
            } else {
              next.delete(paramKey);
            }
            return next;
          },
          { replace: true },
        );
        setDebouncedValue(value);
      }, debounce);
    },
    [paramKey, debounce, setSearchParams],
  );

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  return { searchValue, onSearchValueChange, debouncedValue } as const;
}
