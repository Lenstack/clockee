import { entities } from "@/generated/client";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";
import { CustomSheet } from "@/components/custom-sheet";
import { SheetClose } from "@/components/ui/sheet";

export const AppNotifications = ({
  notifications,
}: {
  notifications?: entities.Notification[];
}) => {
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
      {notifications && notifications.length > 0 ? (
        <div className="space-y-4">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className="rounded-lg border bg-card p-4 text-card-foreground"
            >
              <p className="font-medium">{notification.title}</p>
              <p className="text-sm text-muted-foreground">
                {notification.message}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-8 text-center text-muted-foreground">
          No notifications yet
        </p>
      )}
    </CustomSheet>
  );
};
