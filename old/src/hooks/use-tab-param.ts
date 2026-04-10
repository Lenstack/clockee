import { useCallback, useRef } from "react";
import { useSearchParams } from "react-router";

interface UseTabParamOptions {
  paramKey?: string;
  defaultTab: string;
  replace?: boolean;
}

export function useTabParam({
  paramKey = "tab",
  defaultTab,
  replace = true,
}: UseTabParamOptions) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabValue = searchParams.get(paramKey) ?? defaultTab;

  const latestRef = useRef<{
    paramKey: string;
    replace: boolean;
    setSearchParams: typeof setSearchParams;
  }>({ paramKey, replace, setSearchParams });

  latestRef.current.paramKey = paramKey;
  latestRef.current.replace = replace;
  latestRef.current.setSearchParams = setSearchParams;

  const onTabValueChange = useCallback((value: string) => {
    const { paramKey, replace, setSearchParams } = latestRef.current;

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(paramKey, value);
        return next;
      },
      { replace },
    );
  }, []);

  return { tabValue, onTabValueChange } as const;
}
