/**
 * Waitlist Page
 *
 * Phase 3: Waitlist management
 * TODO: Replace with real waitlist data
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { User, Mail, Clock } from "lucide-react";

export const WaitlistPage = () => {
  const mockWaitlist = [
    {
      id: 1,
      name: "David Brown",
      email: "david@example.com",
      joinedAt: "2024-04-10",
      priority: "high",
    },
    {
      id: 2,
      name: "Eva Green",
      email: "eva@example.com",
      joinedAt: "2024-04-09",
      priority: "normal",
    },
    {
      id: 3,
      name: "Frank Miller",
      email: "frank@example.com",
      joinedAt: "2024-04-08",
      priority: "normal",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Waitlist</h1>
          <p className="text-sm text-muted-foreground">
            Manage customer waitlist
          </p>
        </div>
        <Button>Manage Waitlist</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Total on Waitlist
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">47</div>
            <p className="text-xs text-muted-foreground">
              Awaiting confirmation
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg Wait Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Clock className="h-6 w-6" />
              <span className="text-3xl font-bold">2.5 days</span>
            </div>
            <p className="text-xs text-muted-foreground">
              From join to booking
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Conversion Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">68%</div>
            <p className="text-xs text-muted-foreground">
              Waitlist to customer
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Waitlist Entries</CardTitle>
          <CardDescription>Latest customers on waitlist</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {mockWaitlist.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between p-3 rounded-lg border"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                  <User className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="font-medium">{entry.name}</p>
                  <p className="text-xs text-muted-foreground">{entry.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Badge
                  variant={
                    entry.priority === "high" ? "destructive" : "secondary"
                  }
                >
                  {entry.priority === "high" ? "High Priority" : "Normal"}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Joined {new Date(entry.joinedAt).toLocaleDateString()}
                </span>
                <Button variant="outline" size="sm">
                  Book
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default WaitlistPage;
