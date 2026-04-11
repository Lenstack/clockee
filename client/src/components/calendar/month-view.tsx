import type { CalendarEvent } from "@/components/calendar/calendar";
import { cn } from "@/lib/utils";

interface MonthViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
}

/**
 * MonthView - Migrated from /old/src/components/calendar/month-view.tsx
 * Phase 7 Task P7-T08
 */
export function MonthView({ date, events, onEventClick }: MonthViewProps) {
  const year = date.getFullYear();
  const month = date.getMonth();

  // Get first day of month
  const firstDay = new Date(year, month, 1);

  // Get starting day (Sunday of the week containing first day)
  const startDate = new Date(firstDay);
  startDate.setDate(firstDay.getDate() - firstDay.getDay());

  // Generate 6 weeks of days
  const weeks = Array.from({ length: 6 }, (_, weekIndex) => {
    return Array.from({ length: 7 }, (_, dayIndex) => {
      const day = new Date(startDate);
      day.setDate(startDate.getDate() + weekIndex * 7 + dayIndex);
      return day;
    });
  });

  const today = new Date();
  const weekDays = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  return (
    <div className="flex h-full flex-col">
      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-border bg-muted/30">
        {weekDays.map((day) => (
          <div
            key={day}
            className="border-r border-border py-3 text-center last:border-r-0"
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <span className="hidden sm:inline">{day}</span>
              <span className="inline sm:hidden">{day.slice(0, 3)}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid flex-1 grid-cols-7 grid-rows-6">
        {weeks.map((week, weekIndex) =>
          week.map((day, dayIndex) => {
            const isCurrentMonth = day.getMonth() === month;
            const isToday =
              day.getDate() === today.getDate() &&
              day.getMonth() === today.getMonth() &&
              day.getFullYear() === today.getFullYear();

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
                key={`${weekIndex}-${dayIndex}`}
                className={cn(
                  "flex min-h-24 flex-col border-b border-r border-border p-2 sm:min-h-28",
                  !isCurrentMonth && "bg-muted/20",
                )}
              >
                <div
                  className={cn(
                    "mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                    isToday && "bg-primary text-primary-foreground",
                    !isCurrentMonth && !isToday && "text-muted-foreground",
                  )}
                >
                  {day.getDate()}
                </div>

                <div className="flex-1 space-y-1 overflow-hidden">
                  {dayEvents.slice(0, 3).map((event) => (
                    <div
                      key={event.id}
                      className="group cursor-pointer truncate rounded-sm border-l-2 bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium transition-colors hover:bg-primary/20"
                      style={{
                        borderLeftColor: event.color || "hsl(var(--primary))",
                      }}
                      onClick={() => onEventClick?.(event)}
                    >
                      {event.title}
                    </div>
                  ))}
                  {dayEvents.length > 3 && (
                    <div className="px-1.5 text-[10px] font-medium text-muted-foreground">
                      +{dayEvents.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
