/**
 * Integrations Page
 * 
 * Phase 4 Task P4-T01: Migrate settings pages
 * Migrated from: /old/src/pages/(protected)/(settings)/integrations.tsx
 */

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { BadgeCheck, BadgeX } from "lucide-react";

export const IntegrationsPage = () => {
  const integrations = [
    {
      type: "calendar",
      name: "Google",
      description: "Sync bookings with Google Calendar.",
      isConfigured: false,
      isActive: false,
    },
    {
      type: "calendar",
      name: "Outlook",
      description: "Sync bookings with Outlook Calendar.",
      isConfigured: false,
      isActive: false,
    },
    {
      type: "calendar",
      name: "Apple",
      description: "Sync bookings with Apple Calendar.",
      isConfigured: false,
      isActive: false,
    },
    {
      type: "conversation",
      name: "WhatsApp",
      description: "Handle conversations and bookings via WhatsApp.",
      isConfigured: false,
      isActive: false,
    },
    {
      type: "conversation",
      name: "Messenger",
      description: "Handle conversations and bookings via Messenger.",
      isConfigured: false,
      isActive: false,
    },
    {
      type: "conversation",
      name: "Instagram",
      description: "Handle conversations and bookings via Instagram.",
      isConfigured: false,
      isActive: false,
    },
    {
      type: "conversation",
      name: "Telegram",
      description: "Handle conversations and bookings via Telegram.",
      isConfigured: true,
      isActive: false,
    },
    {
      type: "conversation",
      name: "Slack",
      description: "Handle conversations and bookings via Slack.",
      isConfigured: false,
      isActive: false,
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Integrations</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {integrations.map((integration, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm">{integration.name}</CardTitle>
                <CardDescription>{integration.description}</CardDescription>
              </div>
              <div className="flex flex-row items-center gap-2">
                <Badge
                  variant="secondary"
                  className={
                    integration.isConfigured
                      ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
                      : ""
                  }
                >
                  {integration.isConfigured ? (
                    <BadgeCheck data-icon="inline-start" className="w-4 h-4" />
                  ) : (
                    <BadgeX data-icon="inline-start" className="w-4 h-4" />
                  )}
                  {integration.isConfigured ? "Configured" : "Not Configured"}
                </Badge>
                <Switch />
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
};
