import { entities } from "@/generated/client";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";

export const AppNotifications = ({
  notifications,
}: {
  notifications?: entities.Notification[];
}) => {
  return (
    <div>
      <Button variant="outline" size="icon" className="rounded-full">
        <Bell className="w-4 h-4" />
      </Button>
    </div>
  );
};
