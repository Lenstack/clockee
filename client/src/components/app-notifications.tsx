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
import { Skeleton } from "@/components/ui/skeleton";
import type { entities } from "@/generated/client";
import { useInfiniteGetNotifications } from "@/hooks/use-notifications";
import { Bell, CircleAlert, RefreshCcw } from "lucide-react";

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
        <Bell className="w-4 h-4" />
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
    <Item variant="outline" className="border-none">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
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
    <Item variant="outline" className="border-none">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading items</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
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
