"use client";

import type { CalendarEvent } from "@/components/calendar/calendar";
import { CurrentTimeIndicator } from "@/components/calendar/current-time-indicator";
import { cn } from "@/lib/utils";

interface WeekViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
}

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
      <div className="hidden grid-cols-[60px_repeat(7,1fr)] border-b border-border sm:grid sm:grid-cols-[80px_repeat(7,1fr)]">
        <div className="border-r border-border p-2" />
        {weekDays.map((day) => {
          const isToday = day.toDateString() === today.toDateString();
          return (
            <div
              key={day.toISOString()}
              className="border-r border-border p-1 text-center sm:p-2"
            >
              <div className="text-[10px] font-medium text-muted-foreground sm:text-xs">
                {day.toLocaleDateString("en-US", { weekday: "short" })}
              </div>
              <div
                className={cn(
                  "mt-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold sm:h-8 sm:w-8 sm:text-sm",
                  isToday && "bg-primary text-primary-foreground",
                )}
              >
                {day.getDate()}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile day headers that show only 3 days at a time */}
      <div className="grid grid-cols-[50px_repeat(3,1fr)] border-b border-border sm:hidden">
        <div className="border-r border-border p-1" />
        {weekDays.slice(0, 3).map((day) => {
          const isToday = day.toDateString() === today.toDateString();
          return (
            <div
              key={day.toISOString()}
              className="border-r border-border p-1 text-center"
            >
              <div className="text-[9px] font-medium text-muted-foreground">
                {day.toLocaleDateString("en-US", { weekday: "short" })}
              </div>
              <div
                className={cn(
                  "mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold",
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
        <div className="grid grid-cols-[50px_repeat(3,1fr)] sm:grid-cols-[60px_repeat(7,1fr)] md:grid-cols-[80px_repeat(7,1fr)]">
          {/* Time column */}
          <div className="sticky left-0 z-10 bg-background">
            {hours.map((hour) => (
              <div
                key={hour}
                className="h-12 border-b border-r border-border px-1 py-1 text-right text-[9px] text-muted-foreground sm:h-16 sm:px-2 sm:text-xs"
              >
                {hour.toString().padStart(2, "0")}:00
              </div>
            ))}
          </div>

          {/* Day columns - show 3 days on mobile, 7 on desktop */}
          {weekDays
            .slice(0, window.innerWidth < 640 ? 3 : 7)
            .map((day, dayIndex) => {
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
                  className="relative border-r border-border"
                >
                  {hours.map((hour) => (
                    <div
                      key={hour}
                      className="h-12 border-b border-border sm:h-16"
                    />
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
                    const top =
                      (startHour * 60 + startMinute) * (hourHeight / 60);
                    const duration =
                      (endHour - startHour) * 60 + (endMinute - startMinute);
                    const height = duration * (hourHeight / 60);

                    return (
                      <div
                        key={event.id}
                        className={cn(
                          "absolute left-0.5 right-0.5 cursor-pointer rounded-lg border-l-2 bg-primary/10 p-0.5 text-[9px] hover:bg-primary/20 sm:left-1 sm:right-1 sm:border-l-4 sm:p-1 sm:text-xs",
                        )}
                        style={{
                          top: `${top}px`,
                          height: `${height}px`,
                          borderLeftColor: event.color || "hsl(var(--primary))",
                        }}
                        onClick={() => onEventClick?.(event)}
                      >
                        <div className="truncate font-semibold">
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
