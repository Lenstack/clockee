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

  const onTabValueChange = (value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(paramKey, value);
        return next;
      },
      { replace },
    );
  };

  return { tabValue, onTabValueChange } as const;
}
