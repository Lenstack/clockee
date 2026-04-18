import { CalendarPageSkeleton, CalendarPageError } from "@/skeletons";
import { useCalendar } from "@/hooks/use-calendar";

export const CalendarPage = () => {
  const { isLoading, isError } = useCalendar();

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
