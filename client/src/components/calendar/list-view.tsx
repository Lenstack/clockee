"use client";

import type { CalendarEvent } from "@/components/calendar/calendar";
import { cn } from "@/lib/utils";

interface ListViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
}

export function ListView({ date, events, onEventClick }: ListViewProps) {
  // Get events for the next 30 days
  const startDate = new Date(date);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 30);

  const filteredEvents = events
    .filter((event) => {
      const eventStart = new Date(event.start);
      return eventStart >= startDate && eventStart < endDate;
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  // Group events by date
  const groupedEvents = filteredEvents.reduce(
    (acc, event) => {
      const dateKey = new Date(event.start).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      });
      if (!acc[dateKey]) {
        acc[dateKey] = [];
      }
      acc[dateKey].push(event);
      return acc;
    },
    {} as Record<string, CalendarEvent[]>,
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="h-full overflow-auto px-6 py-4">
      {Object.keys(groupedEvents).length === 0 ? (
        <div className="flex h-full items-center justify-center">
          <p className="text-sm text-muted-foreground">No events scheduled</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedEvents).map(([dateKey, dateEvents]) => {
            const eventDate = new Date(dateEvents[0].start);
            eventDate.setHours(0, 0, 0, 0);
            const isToday = eventDate.getTime() === today.getTime();

            return (
              <div key={dateKey}>
                <h3
                  className={cn(
                    "mb-3 text-sm font-semibold tracking-tight",
                    isToday && "text-primary",
                  )}
                >
                  {dateKey}
                  {isToday && " (Today)"}
                </h3>
                <div className="space-y-2">
                  {dateEvents.map((event) => (
                    <div
                      key={event.id}
                      className="group cursor-pointer rounded-lg border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
                      onClick={() => onEventClick?.(event)}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              event.color || "hsl(var(--primary))",
                          }}
                        />
                        <div className="flex-1 space-y-1">
                          <h4 className="text-sm font-semibold leading-tight">
                            {event.title}
                          </h4>
                          <p className="text-xs text-muted-foreground">
                            {event.start.toLocaleTimeString("en-US", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            -{" "}
                            {event.end.toLocaleTimeString("en-US", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
