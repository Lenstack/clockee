import {
  AccountNotificationsPageSkeleton,
  AccountNotificationsPageError,
} from "@/skeletons";
import { useAccountNotifications } from "@/hooks/use-account-notifications";

export const AccountNotificationsPage = () => {
  const { isLoading, isError } = useAccountNotifications();

  if (isLoading) {
    return <AccountNotificationsPageSkeleton />;
  }

  if (isError) {
    return <AccountNotificationsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Notifications content will be implemented */}
    </div>
  );
};
