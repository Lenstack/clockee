"use client";

import type { CalendarEvent } from "@/components/calendar/calendar";
import { CurrentTimeIndicator } from "@/components/calendar/current-time-indicator";
import { cn } from "@/lib/utils";

interface TeamViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
  teamMembers: string[];
}

export function TeamView({
  date,
  events,
  onEventClick,
  teamMembers,
}: TeamViewProps) {
  const hours = Array.from({ length: 24 }, (_, i) => i);

  // Calculate start of week (Sunday)
  const startOfWeek = new Date(date);
  startOfWeek.setDate(date.getDate() - date.getDay());

  // If no team members provided, use default ones
  const members =
    teamMembers.length > 0
      ? teamMembers
      : ["Leonardo Ospina", "Sarah Chen", "Mike Johnson"];

  const isToday = (checkDate: Date) => {
    const today = new Date();
    return (
      checkDate.getDate() === today.getDate() &&
      checkDate.getMonth() === today.getMonth() &&
      checkDate.getFullYear() === today.getFullYear()
    );
  };

  const getEventsForMemberAndDate = (member: string, eventDate: Date) => {
    return events.filter((event) => {
      const start = new Date(event.start);
      return (
        event.teamMember === member &&
        start.getDate() === eventDate.getDate() &&
        start.getMonth() === eventDate.getMonth() &&
        start.getFullYear() === eventDate.getFullYear()
      );
    });
  };

  const currentDay = new Date(startOfWeek);

  return (
    <div className="flex h-full flex-col">
      <div className="sticky top-0 z-10 border-b border-border bg-background">
        <div className="grid grid-cols-[64px_1fr] sm:grid-cols-[80px_1fr]">
          <div className="flex items-center justify-end border-r border-border bg-muted/30 pr-3 py-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Time
            </span>
          </div>
          <div className="grid grid-cols-3">
            {members.map((member, index) => (
              <div
                key={member}
                className={cn(
                  "flex items-center justify-center border-r border-border bg-muted/30 px-2 py-3",
                  index === members.length - 1 && "border-r-0",
                )}
              >
                <span className="truncate text-sm font-semibold">{member}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative flex-1 overflow-auto">
        <div className="grid min-h-full grid-cols-[64px_1fr] sm:grid-cols-[80px_1fr]">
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

          {/* Team members columns */}
          <div className="grid grid-cols-3">
            {members.map((member, memberIndex) => (
              <div
                key={member}
                className={cn(
                  "relative border-r border-border bg-background",
                  memberIndex === members.length - 1 && "border-r-0",
                )}
              >
                {/* Hour lines */}
                {hours.map((hour) => (
                  <div key={hour} className="h-16 border-b border-border" />
                ))}

                {/* Current time indicator */}
                {isToday(currentDay) && <CurrentTimeIndicator />}

                {/* Events for this team member */}
                {getEventsForMemberAndDate(member, currentDay).map((event) => {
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
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
