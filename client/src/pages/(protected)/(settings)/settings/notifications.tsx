import { NotificationsPageSkeleton, NotificationsPageError } from "@/skeletons";
import { useNotifications } from "@/hooks/use-notifications";

export const NotificationsPage = () => {
  const { isLoading, isError } = useNotifications();

  if (isLoading) {
    return <NotificationsPageSkeleton />;
  }

  if (isError) {
    return <NotificationsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Notifications content will be implemented */}
    </div>
  );
};
