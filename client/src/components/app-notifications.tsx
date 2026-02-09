import { type entities } from "@/generated/client";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";
import { CustomSheet } from "@/components/custom-sheet";
import { SheetClose } from "@/components/ui/sheet";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { useEffect, useState } from "react";
import { createServerApi } from "@/lib/api";
import { Loader2 } from "lucide-react";

export const AppNotifications = () => {
  const [notifications, setNotifications] = useState<entities.Notification[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const getNotifications = async () => {
    setLoading(true);
    setError(null);
    try {
      const api = await createServerApi("private");
      const { notifications } = await api.notifications.GetNotifications({
        category: "all",
        priority: 5,
        type: "all",
        unread_only: true,
      });
      setNotifications(notifications || []);
    } catch (err) {
      setError("Failed to load notifications. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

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
        <div className="flex flex-col items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">
            Loading notifications...
          </p>
        </div>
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
