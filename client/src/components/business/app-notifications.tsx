/**
 * App Notifications Component
 *
 * Displays user notifications in a sheet/drawer.
 *
 * Phase 7 Task P7-T11 - Migrated from /old/src/components/app-notifications.tsx
 * TODO: Connect to real notifications service
 */

import { CustomSheet } from "@/components/business/custom-sheet";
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
import { Bell, BellDot, Loader2, RefreshCcw } from "lucide-react";
import { useState } from "react";

// Mock notification type for UI testing
interface Notification {
  Id: string;
  Title: string;
  Message: string;
  Priority: number;
}

// Mock data for UI testing - TODO: Replace with real API
const MOCK_NOTIFICATIONS: Notification[] = [
  { Id: "1", Title: "Welcome", Message: "Welcome to Clockee!", Priority: 0 },
  {
    Id: "2",
    Title: "New Feature",
    Message: "Check out our latest updates",
    Priority: 1,
  },
];

export function AppNotifications() {
  // TODO: Replace with real notifications hook
  // const { data, isLoading, isError } = useInfiniteGetNotifications(orgId);

  const [isOpen, setIsOpen] = useState(false);
  const notifications = MOCK_NOTIFICATIONS;
  const isLoading = false;
  const isError = false;
  const hasNextPage = false;
  const isFetchingNextPage = false;

  const renderNotificationItem = (notification: Notification) => (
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
        <SheetClose>
          <Button variant="outline">Close</Button>
        </SheetClose>
      }
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <div className="flex flex-col gap-2">
        {isLoading
          ? renderSkeleton()
          : isError
            ? renderError()
            : notifications.length === 0
              ? renderEmpty()
              : notifications?.map((notification) =>
                  renderNotificationItem(notification),
                )}
      </div>
      <div className="flex justify-center items-center pt-4">
        {hasNextPage && (
          <Button
            onClick={() => {}} // TODO: Implement fetchNextPage
            disabled={isFetchingNextPage}
            variant="outline"
            size="icon-lg"
            className="rounded-full"
          >
            <RefreshCcw
              className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPage ? "animate-spin" : ""}`}
            />
          </Button>
        )}
      </div>
    </CustomSheet>
  );
}
