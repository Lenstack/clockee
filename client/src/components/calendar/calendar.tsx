"use client";

import { useState } from "react";
import { CalendarHeader } from "./calendar-header";
import { DayView } from "@/components/calendar/day-view";
import { WeekView } from "@/components/calendar/week-view";
import { MonthView } from "@/components/calendar/month-view";
import { ListView } from "@/components/calendar/list-view";

export type CalendarView = "day" | "week" | "month" | "list";

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  color?: string;
}

interface CalendarProps {
  events?: CalendarEvent[];
  defaultView?: CalendarView;
  onEventClick?: (event: CalendarEvent) => void;
}

export function Calendar({
  events = [],
  defaultView = "week",
  onEventClick,
}: CalendarProps) {
  const [view, setView] = useState<CalendarView>(defaultView);
  const [currentDate, setCurrentDate] = useState(new Date());

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const goToPrevious = () => {
    const newDate = new Date(currentDate);
    switch (view) {
      case "day":
        newDate.setDate(newDate.getDate() - 1);
        break;
      case "week":
        newDate.setDate(newDate.getDate() - 7);
        break;
      case "month":
        newDate.setMonth(newDate.getMonth() - 1);
        break;
      case "list":
        newDate.setDate(newDate.getDate() - 7);
        break;
    }
    setCurrentDate(newDate);
  };

  const goToNext = () => {
    const newDate = new Date(currentDate);
    switch (view) {
      case "day":
        newDate.setDate(newDate.getDate() + 1);
        break;
      case "week":
        newDate.setDate(newDate.getDate() + 7);
        break;
      case "month":
        newDate.setMonth(newDate.getMonth() + 1);
        break;
      case "list":
        newDate.setDate(newDate.getDate() + 7);
        break;
    }
    setCurrentDate(newDate);
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      <CalendarHeader
        view={view}
        onViewChange={setView}
        currentDate={currentDate}
        onPrevious={goToPrevious}
        onNext={goToNext}
        onToday={goToToday}
      />

      <div className="flex-1 overflow-auto">
        {view === "day" && (
          <DayView
            date={currentDate}
            events={events}
            onEventClick={onEventClick}
          />
        )}
        {view === "week" && (
          <WeekView
            date={currentDate}
            events={events}
            onEventClick={onEventClick}
          />
        )}
        {view === "month" && (
          <MonthView
            date={currentDate}
            events={events}
            onEventClick={onEventClick}
          />
        )}
        {view === "list" && (
          <ListView
            date={currentDate}
            events={events}
            onEventClick={onEventClick}
          />
        )}
      </div>
    </div>
  );
}
