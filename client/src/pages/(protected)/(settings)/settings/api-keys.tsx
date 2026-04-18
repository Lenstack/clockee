import { ApiKeysPageSkeleton, ApiKeysPageError } from "@/skeletons";
import { useApiKeys } from "@/hooks/use-api-keys";

export const ApiKeysPage = () => {
  const { isLoading, isError } = useApiKeys();

  if (isLoading) {
    return <ApiKeysPageSkeleton />;
  }

  if (isError) {
    return <ApiKeysPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* API keys content will be implemented */}
    </div>
  );
};
