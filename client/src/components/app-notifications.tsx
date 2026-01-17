import { entities } from "@/generated/client";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

export const AppNotifications = ({
  notifications,
}: {
  notifications?: entities.Notification[];
}) => {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="rounded-full">
          <Bell className="w-4 h-4" />
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <div className="mb-3 h-1 w-16 rounded-full bg-primary" />
          <SheetTitle className="text-xl font-semibold">
            Notifications
          </SheetTitle>
          <SheetDescription>Notifications</SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
};
