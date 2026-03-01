import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

interface UseSearchParamOptions {
  paramKey?: string;
  debounce?: number;
}

export function useSearchParam({
  paramKey = "search",
  debounce = 400,
}: UseSearchParamOptions = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const debouncedValue = searchParams.get(paramKey) ?? "";

  const [searchValue, setSearchValue] = useState<string>(() => debouncedValue);

  const latestRef = useRef<{
    paramKey: string;
    debounce: number;
    setSearchParams: typeof setSearchParams;
  }>({ paramKey, debounce, setSearchParams });

  latestRef.current.paramKey = paramKey;
  latestRef.current.debounce = debounce;
  latestRef.current.setSearchParams = setSearchParams;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onSearchValueChange = useCallback((value: string) => {
    setSearchValue(value);

    if (timerRef.current !== null) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      const { paramKey, debounce: _d, setSearchParams } = latestRef.current;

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

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  return { searchValue, onSearchValueChange, debouncedValue } as const;
}
