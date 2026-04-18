import { StaffPageSkeleton, StaffPageError } from "@/skeletons";
import { useStaff } from "@/hooks/use-staff";

export const StaffPage = () => {
  const { isLoading, isError } = useStaff();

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
