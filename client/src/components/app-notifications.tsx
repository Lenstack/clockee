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
import { useSession } from "@/contexts/session-context";
import type { entities } from "@/generated/client";
import {
  useInfiniteGetNotifications,
  //useNotificationStream,
} from "@/hooks/use-notifications";
import { Bell, BellDot, Loader2, RefreshCcw } from "lucide-react";

export const AppNotifications = () => {
  const { currentOrganizationId } = useSession();
  if (!currentOrganizationId) return null;

  const {
    data: resNotifications,
    fetchNextPage: fetchNextPageNotifications,
    hasNextPage: hasNextPageNotifications,
    isFetchingNextPage: isFetchingNextPageNotifications,
    isLoading: isLoadingNotifications,
    isError: isErrorNotifications,
  } = useInfiniteGetNotifications(currentOrganizationId, 20);
  //useNotificationStream();

  const notifications =
    resNotifications?.pages.flatMap(
      (resNotification) => resNotification.items,
    ) ?? [];

  const renderNotificationItem = (notification: entities.Notification) => (
    <Item variant="outline" key={notification.Id}>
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
          {notifications.length === 0 ? (
            <Bell className="w-4 h-4" />
          ) : (
            <BellDot className="w-4 h-4 animate-pulse" />
          )}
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
      <div className="flex flex-col gap-2">
        {isLoadingNotifications
          ? renderSkeleton()
          : isErrorNotifications
            ? renderError()
            : notifications.length === 0
              ? renderEmpty()
              : notifications?.map((notification) =>
                  renderNotificationItem(notification),
                )}
      </div>
      <div className="flex justify-center items-center pt-4">
        {hasNextPageNotifications && (
          <Button
            onClick={() => fetchNextPageNotifications()}
            disabled={isFetchingNextPageNotifications}
            variant="outline"
            size="icon-lg"
            className="rounded-full"
          >
            <RefreshCcw
              className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageNotifications ? "animate-spin" : ""}`}
            />
          </Button>
        )}
      </div>
    </CustomSheet>
  );
};
