import { entities } from "@/generated/client";
import { Button } from "@/components/ui/button";
import { Bell, Icon } from "lucide-react";
import { CustomSheet } from "@/components/custom-sheet";
import { SheetClose } from "@/components/ui/sheet";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";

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
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Bell className="w-4 h-4" />
            </EmptyMedia>
            <EmptyTitle>Without notifications</EmptyTitle>
            <EmptyDescription>
              Currently, you have no notifications.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </CustomSheet>
  );
};
