import { entities } from "@/generated/client";

export const AppNotifications = ({
  notifications,
}: {
  notifications?: entities.Notification[];
}) => {
  return (
    <div>
      <h1>App Notifications</h1>
    </div>
  );
};
