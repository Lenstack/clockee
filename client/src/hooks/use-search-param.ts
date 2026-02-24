import { useSearchParams } from "react-router";
import { useCallback, useEffect, useRef, useState } from "react";

interface UseSearchParamOptions {
  paramKey?: string;
  debounce?: number;
}

export function useSearchParam({
  paramKey = "search",
  debounce = 400,
}: UseSearchParamOptions = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialValue = searchParams.get(paramKey) ?? "";

  const [searchValue, setSearchValue] = useState(initialValue);
  const [debouncedValue, setDebouncedValue] = useState(initialValue);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onSearchValueChange = useCallback(
    (value: string) => {
      setSearchValue(value);

      if (timerRef.current) clearTimeout(timerRef.current);

      timerRef.current = setTimeout(() => {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (value) next.set(paramKey, value);
            else next.delete(paramKey);
            return next;
          },
          { replace: true },
        );

        setDebouncedValue(value);
      }, debounce);
    },
    [debounce, paramKey, setSearchParams],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return {
    searchValue,
    onSearchValueChange,
    debouncedValue,
  } as const;
}
