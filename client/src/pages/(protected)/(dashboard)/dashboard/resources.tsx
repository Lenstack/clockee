import { ResourcesPageSkeleton, ResourcesPageError } from "@/skeletons";

export const ResourcesPage = () => {
  const isLoading = true;
  const isError = false;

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
