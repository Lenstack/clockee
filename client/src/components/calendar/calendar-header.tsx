"use client";

import {
  ChevronLeft,
  ChevronRight,
  CalendarIcon,
  Grid3x3,
  Columns3,
  ListCollapse,
  Calendar1,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CalendarView } from "@/components/calendar/calendar";

interface CalendarHeaderProps {
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  currentDate: Date;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}

export function CalendarHeader({
  view,
  onViewChange,
  currentDate,
  onPrevious,
  onNext,
  onToday,
}: CalendarHeaderProps) {
  const formatDate = () => {
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: "long",
      day: view === "day" ? "numeric" : undefined,
    };

    if (view === "week") {
      const startOfWeek = new Date(currentDate);
      startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);

      return `${startOfWeek.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} - ${endOfWeek.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
    }

    return currentDate.toLocaleDateString("en-US", options);
  };

  const formatDateMobile = () => {
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: "short",
      day: view === "day" ? "numeric" : undefined,
    };

    if (view === "week") {
      const startOfWeek = new Date(currentDate);
      startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);

      return `${startOfWeek.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${endOfWeek.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    }

    return currentDate.toLocaleDateString("en-US", options);
  };

  const getViewLabel = (viewType: CalendarView) => {
    return viewType.charAt(0).toUpperCase() + viewType.slice(1);
  };

  return (
    <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={onPrevious}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          onClick={onToday}
          className="px-2 sm:px-4 bg-transparent"
        >
          <span className="hidden sm:inline">Today</span>
          <span className="inline sm:hidden">Today</span>
        </Button>
        <Button variant="outline" size="icon" onClick={onNext}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <h2 className="ml-2 text-sm font-semibold sm:ml-4 sm:text-lg">
          <span className="hidden md:inline">{formatDate()}</span>
          <span className="inline md:hidden">{formatDateMobile()}</span>
        </h2>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="w-full sm:w-auto bg-transparent">
            <CalendarIcon className="h-4 w-4" />
            {getViewLabel(view)}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onViewChange("day")}>
            <Calendar1 className="h-4 w-4" />
            Day
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onViewChange("week")}>
            <Columns3 className="h-4 w-4" />
            Week
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onViewChange("month")}>
            <Grid3x3 className="h-4 w-4" />
            Month
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onViewChange("list")}>
            <ListCollapse className="h-4 w-4" />
            List
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
