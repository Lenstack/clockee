import { CalendarPageSkeleton, CalendarPageError } from "@/skeletons";

export const CalendarPage = () => {
  const isLoading = true;
  const isError = false;

  if (isLoading) {
    return <CalendarPageSkeleton />;
  }

  if (isError) {
    return <CalendarPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Calendar content will be implemented */}
    </div>
  );
};
