import type { CalendarEvent } from "@/components/calendar/calendar";
import { CurrentTimeIndicator } from "@/components/calendar/current-time-indicator";
import { cn } from "@/lib/utils";

interface WeekViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
}

/**
 * WeekView - Migrated from /old/src/components/calendar/week-view.tsx
 * Phase 7 Task P7-T08
 */
export function WeekView({ date, events, onEventClick }: WeekViewProps) {
  const hours = Array.from({ length: 24 }, (_, i) => i);

  // Get start of week (Sunday)
  const startOfWeek = new Date(date);
  startOfWeek.setDate(date.getDate() - date.getDay());

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(startOfWeek);
    day.setDate(startOfWeek.getDate() + i);
    return day;
  });

  const today = new Date();

  return (
    <div className="flex h-full flex-col">
      {/* Day headers */}
      <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-border sm:grid-cols-[80px_repeat(7,1fr)]">
        <div className="flex items-center justify-end border-r border-border bg-muted/30 pr-3 py-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Time
          </span>
        </div>
        {weekDays.map((day) => {
          const isToday = day.toDateString() === today.toDateString();
          return (
            <div
              key={day.toISOString()}
              className="flex flex-col items-center justify-center border-r border-border bg-muted/30 py-2"
            >
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {day.toLocaleDateString("en-US", { weekday: "short" })}
              </div>
              <div
                className={cn(
                  "mt-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold",
                  isToday && "bg-primary text-primary-foreground",
                )}
              >
                {day.getDate()}
              </div>
            </div>
          );
        })}
      </div>

      {/* Time grid */}
      <div className="relative flex-1 overflow-auto">
        <div className="grid grid-cols-[64px_repeat(7,1fr)] sm:grid-cols-[80px_repeat(7,1fr)]">
          {/* Time column */}
          <div className="sticky left-0 z-10 border-r border-border bg-background">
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

          {/* Day columns */}
          {weekDays.map((day) => {
            const isToday = day.toDateString() === today.toDateString();
            const dayEvents = events.filter((event) => {
              const eventDate = new Date(event.start);
              return (
                eventDate.getDate() === day.getDate() &&
                eventDate.getMonth() === day.getMonth() &&
                eventDate.getFullYear() === day.getFullYear()
              );
            });

            return (
              <div
                key={day.toISOString()}
                className="relative border-r border-border bg-background"
              >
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
                  const top =
                    (startHour * 60 + startMinute) * (hourHeight / 60);
                  const duration =
                    (endHour - startHour) * 60 + (endMinute - startMinute);
                  const height = duration * (hourHeight / 60);

                  return (
                    <div
                      key={event.id}
                      className={cn(
                        "absolute left-1 right-1 cursor-pointer rounded-sm border-l-[3px] bg-primary/10 px-1 py-0.5 text-[11px] transition-colors hover:bg-primary/20",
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
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
