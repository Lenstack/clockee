import { LocationsPageSkeleton, LocationsPageError } from "@/skeletons";

export const LocationsPage = () => {
  const isLoading = true;
  const isError = false;

  if (isLoading) {
    return <LocationsPageSkeleton />;
  }

  if (isError) {
    return <LocationsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Locations content will be implemented */}
    </div>
  );
};
