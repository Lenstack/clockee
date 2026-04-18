import { LocationsPageSkeleton, LocationsPageError } from "@/skeletons";
import { useLocations } from "@/hooks/use-locations";

export const LocationsPage = () => {
  const {  isLoading, isError } = useLocations();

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
