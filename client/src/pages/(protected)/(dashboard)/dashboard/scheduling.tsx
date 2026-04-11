/**
 * Scheduling Page
 *
 * Phase 3: Scheduling management view
 * TODO: Replace with real scheduling data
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
import { Calendar, Clock, Users } from "lucide-react";
import { useScheduling } from "@/hooks/use-dashboard-stats";

export const SchedulingPage = () => {
  const { slots, isLoading } = useScheduling();

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Scheduling</h1>
          <p className="text-sm text-muted-foreground">
            Manage availability and time slots
          </p>
        </div>
        <Button>Configure Availability</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Available Slots
            </CardTitle>
            <CardDescription>Upcoming availability</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : (
              <div className="space-y-2">
                {slots.slice(0, 5).map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">
                        {new Date(slot.startTime).toLocaleDateString()} -{" "}
                        {new Date(slot.startTime).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <Badge variant={slot.isAvailable ? "default" : "secondary"}>
                      {slot.isAvailable ? "Available" : "Booked"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Quick Stats
            </CardTitle>
            <CardDescription>Scheduling overview</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                Available Slots
              </span>
              <span className="font-medium">
                {slots.filter((s) => s.isAvailable).length} / {slots.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                Bookings This Week
              </span>
              <span className="font-medium">12</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">
                No-show Rate
              </span>
              <span className="font-medium">5%</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SchedulingPage;
