/**
 * Calendar Page
 *
 * Phase 3: Migrated from old/src/pages/(protected)/(dashboard)/calendar.tsx
 * Calendar view page
 *
 * TODO: Integrate with real calendar library and data
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";

/**
 * Calendar page component
 *
 * Shows monthly calendar view with appointments
 */
export const CalendarPage = () => {
  const [currentDate] = useState(new Date());

  // Simple calendar grid placeholder
  const daysInMonth = 30; // Simplified
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="text-sm text-muted-foreground">
            View and manage appointments
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-medium min-w-[200px] text-center">
            {currentDate.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </span>
          <Button variant="outline" size="icon">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5" />
            {currentDate.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </CardTitle>
          <CardDescription>
            Your scheduled appointments and events
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Calendar Grid Placeholder */}
          <div className="grid grid-cols-7 gap-1">
            {/* Day headers */}
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div
                key={day}
                className="text-center text-sm font-medium py-2 text-muted-foreground"
              >
                {day}
              </div>
            ))}

            {/* Calendar days */}
            {days.map((day) => (
              <div
                key={day}
                className="aspect-square border rounded-md p-2 text-sm hover:bg-accent cursor-pointer relative"
              >
                <span>{day}</span>
                {/* Mock event indicator */}
                {day % 5 === 0 && (
                  <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 rounded-lg bg-muted text-center text-muted-foreground">
            <p>Full calendar integration coming soon</p>
            <p className="text-xs">Use FullCalendar or similar library</p>
          </div>
        </CardContent>
      </Card>

      {/* Upcoming Events */}
      <Card>
        <CardHeader>
          <CardTitle>Upcoming Appointments</CardTitle>
          <CardDescription>Next 7 days</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {[1, 2, 3].map((i) => (
              <li
                key={i}
                className="flex items-center gap-4 p-3 rounded-lg border"
              >
                <div className="text-center min-w-[60px]">
                  <div className="text-xs text-muted-foreground">APR</div>
                  <div className="text-lg font-bold">{10 + i}</div>
                </div>
                <div className="flex-1">
                  <p className="font-medium">Appointment with Customer {i}</p>
                  <p className="text-sm text-muted-foreground">
                    10:00 AM - 10:30 AM
                  </p>
                </div>
                <Button variant="outline" size="sm">
                  Details
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

export default CalendarPage;
