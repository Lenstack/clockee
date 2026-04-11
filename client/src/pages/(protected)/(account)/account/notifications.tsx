/**
 * Account Notifications Page
 * 
 * Phase 4 Task P4-T02: Migrate account pages
 * Migrated from: /old/src/pages/(protected)/(account)/notifications.tsx
 */

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export const AccountNotificationsPage = () => {
  const notifications = [
    {
      id: 1,
      name: "Email Notifications",
      description: "Receive notifications via email for selected categories.",
      isActive: false,
    },
    {
      id: 2,
      name: "Push Notifications",
      description:
        "Receive notifications via push notifications for selected categories.",
      isActive: false,
    },
    {
      id: 3,
      name: "SMS Notifications",
      description: "Receive notifications via SMS for selected categories.",
      isActive: false,
    },
    {
      id: 4,
      name: "Web Notifications",
      description:
        "Receive notifications via web notifications for selected categories.",
      isActive: false,
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Notifications</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Push Notifications</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Email Notifications</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">System Notifications</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {notifications.map((notification, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm">{notification.name}</CardTitle>
                <CardDescription>{notification.description}</CardDescription>
              </div>
              <Switch />
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
};
