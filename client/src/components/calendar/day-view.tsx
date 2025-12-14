"use client";
import type { CalendarEvent } from "@/components/calendar/calendar";
import { CurrentTimeIndicator } from "@/components/calendar/current-time-indicator";
import { cn } from "@/lib/utils";

interface DayViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
}

export function DayView({ date, events, onEventClick }: DayViewProps) {
  const hours = Array.from({ length: 24 }, (_, i) => i);

  const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
  const dateString = date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const dayEvents = events.filter((event) => {
    const eventDate = new Date(event.start);
    return (
      eventDate.getDate() === date.getDate() &&
      eventDate.getMonth() === date.getMonth() &&
      eventDate.getFullYear() === date.getFullYear()
    );
  });

  const isToday = new Date().toDateString() === date.toDateString();

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border p-3 sm:p-4">
        <h3 className="text-xs font-medium text-muted-foreground sm:text-sm">
          {dayName}
        </h3>
        <p className="text-lg font-semibold sm:text-xl">{dateString}</p>
      </div>

      <div className="relative flex-1">
        <div className="grid h-full grid-cols-[60px_1fr] sm:grid-cols-[80px_1fr]">
          {/* Time column */}
          <div className="border-r border-border">
            {hours.map((hour) => (
              <div
                key={hour}
                className="h-12 border-b border-border px-1 py-1 text-right text-[10px] text-muted-foreground sm:h-16 sm:px-2 sm:text-xs"
              >
                {hour.toString().padStart(2, "0")}:00
              </div>
            ))}
          </div>

          {/* Events column */}
          <div className="relative">
            {hours.map((hour) => (
              <div key={hour} className="h-12 border-b border-border sm:h-16" />
            ))}

            {/* Current time indicator */}
            {isToday && <CurrentTimeIndicator />}

            {/* Events */}
            {dayEvents.map((event) => {
              const startHour = event.start.getHours();
              const startMinute = event.start.getMinutes();
              const endHour = event.end.getHours();
              const endMinute = event.end.getMinutes();

              const hourHeight = window.innerWidth < 640 ? 48 : 64;
              const top = (startHour * 60 + startMinute) * (hourHeight / 60);
              const duration =
                (endHour - startHour) * 60 + (endMinute - startMinute);
              const height = duration * (hourHeight / 60);

              return (
                <div
                  key={event.id}
                  className={cn(
                    "absolute left-0.5 right-0.5 cursor-pointer rounded-lg border-l-4 bg-primary/10 p-1 text-[10px] hover:bg-primary/20 sm:left-1 sm:right-1 sm:p-2 sm:text-xs",
                  )}
                  style={{
                    top: `${top}px`,
                    height: `${height}px`,
                    borderLeftColor: event.color || "hsl(var(--primary))",
                  }}
                  onClick={() => onEventClick?.(event)}
                >
                  <div className="truncate font-semibold">{event.title}</div>
                  <div className="hidden text-muted-foreground sm:block">
                    {event.start.toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
