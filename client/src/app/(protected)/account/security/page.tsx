import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Switch } from "@/components/ui/switch";
import { BadgeX, Cookie, LogOut } from "lucide-react";

export default function AccountSecurityPage() {
  const securitySettings = [
    {
      id: 1,
      name: "Two-Factor Authentication",
      description:
        "Enable two-factor authentication for enhanced account security.",
      isActive: false,
    },
    {
      id: 2,
      name: "Login Alerts",
      description: "Receive email alerts for suspicious login attempts.",
      isActive: true,
    },
    {
      id: 3,
      name: "Session Management",
      description:
        "Automatically log out inactive sessions after a period of time.",
      isActive: false,
    },
    {
      id: 4,
      name: "Password Strength Enforcement",
      description: "Require strong passwords with regular updates.",
      isActive: true,
    },
  ];

  const sessionHistory = [
    {
      id: "14662add-3bf8-49b8-a082-c957ee6679be",
      userAgent: "Chrome 91.0.4472.124",
      ip: "192.168.1.1",
      createdAt: new Date("2023-01-01T12:00:00Z"),
      lastActivityAt: new Date("2023-01-01T12:00:00Z"),
      isActive: false,
    },
    {
      id: "24662add-3bf8-49b8-a082-c957ee6679be",
      userAgent: "Chrome 91.0.4472.124",
      ip: "192.168.1.1",
      createdAt: new Date("2023-01-01T12:00:00Z"),
      lastActivityAt: new Date("2023-01-01T12:00:00Z"),
      isActive: true,
    },
    {
      id: "34662add-3bf8-49b8-a082-c957ee6679be",
      userAgent: "Chrome 91.0.4472.124",
      ip: "192.168.1.1",
      createdAt: new Date("2023-01-01T12:00:00Z"),
      lastActivityAt: new Date("2023-01-01T12:00:00Z"),
      isActive: false,
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Sessions</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              1
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Failed Logins</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Security Events</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              2
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Last Audit</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              1d
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {securitySettings.map((setting, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm">{setting.name}</CardTitle>
                <CardDescription>{setting.description}</CardDescription>
              </div>
              <Switch checked={setting.isActive} />
            </CardHeader>
          </Card>
        ))}
      </div>
      <div>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Current Session History</CardTitle>
            <CardDescription className="text-sm">Last 30 days</CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {sessionHistory.map((session, key) => (
          <Item variant="outline" key={key} className="bg-card">
            <ItemMedia variant="icon">
              <Cookie className="w-4 h-4" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{session.userAgent}</ItemTitle>
              <ItemDescription>{session.ip}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge
                variant="secondary"
                className={
                  session.isActive
                    ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
                    : ""
                }
              >
                <BadgeX data-icon="inline-start" />
                {session.isActive ? "Active" : "Inactive"}
              </Badge>
              <Button variant="outline" size="icon-sm">
                <LogOut className="w-4 h-4" />
              </Button>
            </ItemActions>
          </Item>
        ))}
      </div>
    </div>
  );
}
