import { StaffPageSkeleton, StaffPageError } from "@/skeletons";

export const StaffPage = () => {
  const isLoading = true;
  const isError = false;

  if (isLoading) {
    return <StaffPageSkeleton />;
  }

  if (isError) {
    return <StaffPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Staff content will be implemented */}
    </div>
  );
};
