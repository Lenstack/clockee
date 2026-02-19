import { CustomSheet } from "@/components/custom-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { SheetClose } from "@/components/ui/sheet";
import type { entities } from "@/generated/client";
import { useInfiniteGetNotifications } from "@/hooks/use-notifications";
import { Bell, BellDot, Loader2, RefreshCcw } from "lucide-react";

export const AppNotifications = () => {
  const {
    data: resNotifications,
    fetchNextPage: fetchNextPageNotifications,
    hasNextPage: hasNextPageNotifications,
    isFetchingNextPage: isFetchingNextPageNotifications,
    isLoading: isLoadingNotifications,
    isError: isErrorNotifications,
  } = useInfiniteGetNotifications(20, "");

  const notifications =
    resNotifications?.pages.flatMap(
      (resNotification) => resNotification.items,
    ) ?? [];

  const renderNotificationItem = (notification: entities.Notification) => (
    <Item variant="outline" className="border-none">
      <ItemMedia variant="icon">
        {notifications && notifications.length > 0 ? (
          <BellDot className="w-4 h-4 animate-pulse" />
        ) : (
          <Bell className="w-4 h-4" />
        )}
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{notification.Title}</ItemTitle>
        <ItemDescription>{notification.Message}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Badge variant="secondary">
          {notification.Priority > 0 ? "Medium" : "Low"}
        </Badge>
      </ItemActions>
    </Item>
  );

  const renderSkeleton = () => (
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
  );

  const renderEmpty = () => (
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
  );

  const renderError = () => (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Bell className="w-4 h-4" />
        </EmptyMedia>
        <EmptyTitle>Error loading notifications</EmptyTitle>
        <EmptyDescription>Please try again later.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );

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
      {isLoadingNotifications
        ? renderSkeleton()
        : isErrorNotifications
          ? renderError()
          : notifications.length === 0
            ? renderEmpty()
            : notifications?.map((notification) =>
                renderNotificationItem(notification),
              )}

      {hasNextPageNotifications && (
        <div className="flex justify-center items-center">
          <Button
            onClick={() => fetchNextPageNotifications()}
            disabled={isFetchingNextPageNotifications}
            variant="outline"
            className="flex items-center gap-2 transition-all duration-200"
          >
            <RefreshCcw
              className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageNotifications ? "animate-spin" : ""}`}
            />
            <span className="transition-opacity duration-200">
              {isFetchingNextPageNotifications ? "Loading..." : "Load more"}
            </span>
          </Button>
        </div>
      )}
    </CustomSheet>
  );
};
