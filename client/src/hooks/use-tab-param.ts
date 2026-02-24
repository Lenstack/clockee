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

  const activeTab = searchParams.get(paramKey) ?? defaultTab;

  const setTab = (value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(paramKey, value);
        return next;
      },
      { replace },
    );
  };

  return { tabValue: activeTab, onTabValueChange: setTab } as const;
}
