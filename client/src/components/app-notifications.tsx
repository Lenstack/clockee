import { CustomSheet } from "@/components/custom-sheet";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { SheetClose } from "@/components/ui/sheet";
import {
  getNotifications,
  markNotificationAsRead,
} from "@/stores/(notifications)/notifications.actions";
import {
  $notifications,
  $notificationsError,
  $notificationsLoading,
} from "@/stores/(notifications)/notifications.store";
import { useStore } from "@nanostores/react";
import { Bell, Loader2 } from "lucide-react";
import { useEffect } from "react";

export const AppNotifications = () => {
  const notifications = useStore($notifications);
  const loading = useStore($notificationsLoading);
  const error = useStore($notificationsError);

  useEffect(() => {
    getNotifications();
  }, []);

  return (
    <CustomSheet
      trigger={
        <Button variant="outline" size="icon" className="rounded-full">
          <Bell className="w-4 h-4" />
        </Button>
      }
      title="Notifications"
      description="Your recent notifications"
      footer={
        <SheetClose asChild>
          <Button variant="outline">Close</Button>
        </SheetClose>
      }
    >
      {loading ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Loader2 className="w-4 h-4 animate-spin" />
            </EmptyMedia>
            <EmptyTitle>Loading notifications</EmptyTitle>
            <EmptyDescription>
              Please wait while we fetch your notifications.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : error ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Bell className="w-4 h-4" />
            </EmptyMedia>
            <EmptyTitle>Error</EmptyTitle>
            <EmptyDescription>{error}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : notifications.length > 0 ? (
        <div className="space-y-4">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className="rounded-lg border bg-card p-4 text-card-foreground"
              onClick={() => markNotificationAsRead(notification.id)}
            >
              <p className="font-medium">{notification.title}</p>
              <p className="text-sm text-muted-foreground">
                {notification.message}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Bell className="w-4 h-4" />
            </EmptyMedia>
            <EmptyTitle>No notifications</EmptyTitle>
            <EmptyDescription>
              You currently have no unread notifications.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </CustomSheet>
  );
};
