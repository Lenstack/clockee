"use client";

import type { CalendarEvent } from "@/components/calendar/calendar";
import { cn } from "@/lib/utils";

interface MonthViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
}

export function MonthView({ date, events, onEventClick }: MonthViewProps) {
  const year = date.getFullYear();
  const month = date.getMonth();

  // Get first day of month
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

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
    <div className="flex h-full flex-col p-2 sm:p-4">
      {/* Month header */}
      <div className="mb-2 sm:mb-4">
        <h2 className="text-lg font-bold sm:text-2xl">
          {date.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </h2>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-border">
        {weekDays.map((day) => (
          <div
            key={day}
            className="p-1 text-center text-[10px] font-medium text-muted-foreground sm:p-2 sm:text-sm"
          >
            <span className="hidden sm:inline">{day}</span>
            <span className="inline sm:hidden">{day.slice(0, 3)}</span>
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid flex-1 grid-cols-7 grid-rows-6 border-l border-t border-border">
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
                  "min-h-16 border-b border-r border-border p-1 sm:min-h-24 sm:p-2",
                  !isCurrentMonth && "bg-muted/30",
                )}
              >
                <div
                  className={cn(
                    "mb-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium sm:mb-1 sm:h-6 sm:w-6 sm:text-sm",
                    isToday && "bg-primary text-primary-foreground",
                    !isCurrentMonth && "text-muted-foreground",
                  )}
                >
                  {day.getDate()}
                </div>

                <div className="space-y-0.5 sm:space-y-1">
                  {dayEvents
                    .slice(0, window.innerWidth < 640 ? 1 : 3)
                    .map((event) => (
                      <div
                        key={event.id}
                        className="cursor-pointer truncate rounded px-0.5 py-0.5 text-[9px] hover:bg-accent sm:px-1 sm:text-xs"
                        style={{
                          backgroundColor: event.color
                            ? `${event.color}20`
                            : undefined,
                          borderLeft: `2px solid ${event.color || "hsl(var(--primary))"}`,
                        }}
                        onClick={() => onEventClick?.(event)}
                      >
                        {event.title}
                      </div>
                    ))}
                  {dayEvents.length > (window.innerWidth < 640 ? 1 : 3) && (
                    <div className="text-[9px] text-muted-foreground sm:text-xs">
                      +{dayEvents.length - (window.innerWidth < 640 ? 1 : 3)}{" "}
                      more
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
