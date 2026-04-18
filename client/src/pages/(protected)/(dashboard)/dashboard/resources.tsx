import { ResourcesPageSkeleton, ResourcesPageError } from "@/skeletons";
import { useResources } from "@/hooks/use-resources";

export const ResourcesPage = () => {
  const {  isLoading, isError } = useResources();

  if (isLoading) {
    return <ResourcesPageSkeleton />;
  }

  if (isError) {
    return <ResourcesPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Resources content will be implemented */}
    </div>
  );
};
