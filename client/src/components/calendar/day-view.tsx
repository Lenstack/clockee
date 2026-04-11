import { CurrentTimeIndicator } from "@/components/calendar/current-time-indicator";
import { cn } from "@/lib/utils";

interface DayViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  color?: string;
  teamMember?: string;
}

/**
 * DayView - Migrated from /old/src/components/calendar/day-view.tsx
 * Phase 7 Task P7-T08
 */
export function DayView({ date, events, onEventClick }: DayViewProps) {
  const hours = Array.from({ length: 24 }, (_, i) => i);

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
      <div className="relative flex-1 overflow-auto">
        <div className="grid h-full grid-cols-[64px_1fr] sm:grid-cols-[80px_1fr]">
          {/* Time column */}
          <div className="border-r border-border bg-background">
            {hours.map((hour) => (
              <div
                key={hour}
                className="flex h-16 items-start justify-end border-b border-border pr-3 pt-1"
              >
                <span className="text-xs font-medium text-muted-foreground">
                  {hour.toString().padStart(2, "0")}:00
                </span>
              </div>
            ))}
          </div>

          {/* Events column */}
          <div className="relative bg-background">
            {hours.map((hour) => (
              <div key={hour} className="h-16 border-b border-border" />
            ))}

            {/* Current time indicator */}
            {isToday && <CurrentTimeIndicator />}

            {/* Events */}
            {dayEvents.map((event) => {
              const startHour = event.start.getHours();
              const startMinute = event.start.getMinutes();
              const endHour = event.end.getHours();
              const endMinute = event.end.getMinutes();

              const hourHeight = 64;
              const top = (startHour * 60 + startMinute) * (hourHeight / 60);
              const duration =
                (endHour - startHour) * 60 + (endMinute - startMinute);
              const height = duration * (hourHeight / 60);

              return (
                <div
                  key={event.id}
                  className={cn(
                    "absolute left-2 right-2 cursor-pointer rounded-md border-l-[3px] bg-primary/10 px-2 py-1.5 text-xs transition-colors hover:bg-primary/20",
                  )}
                  style={{
                    top: `${top}px`,
                    height: `${height}px`,
                    borderLeftColor: event.color || "hsl(var(--primary))",
                  }}
                  onClick={() => onEventClick?.(event)}
                >
                  <div className="truncate font-semibold leading-tight">
                    {event.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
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
