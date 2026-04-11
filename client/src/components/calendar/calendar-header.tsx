import {
  ChevronLeft,
  ChevronRight,
  CalendarIcon,
  Calendar1,
  Columns3,
  Grid3x3,
  ListCollapse,
  Users,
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

/**
 * CalendarHeader - Migrated from /old/src/components/calendar/calendar-header.tsx
 * Phase 7 Task P7-T08
 */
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
      day: view === "day" || view === "team" ? "numeric" : undefined,
    };

    if (view === "week") {
      const startOfWeek = new Date(currentDate);
      startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);

      const startMonth = startOfWeek.toLocaleDateString("en-US", {
        month: "long",
      });
      const endMonth = endOfWeek.toLocaleDateString("en-US", { month: "long" });
      const startYear = startOfWeek.getFullYear();
      const endYear = endOfWeek.getFullYear();

      if (startYear === endYear && startMonth === endMonth) {
        return `${startMonth} ${startOfWeek.getDate()} - ${endOfWeek.getDate()}, ${startYear}`;
      } else if (startYear === endYear) {
        return `${startMonth} ${startOfWeek.getDate()} - ${endMonth} ${endOfWeek.getDate()}, ${startYear}`;
      } else {
        return `${startMonth} ${startOfWeek.getDate()}, ${startYear} - ${endMonth} ${endOfWeek.getDate()}, ${endYear}`;
      }
    }

    return currentDate.toLocaleDateString("en-US", options);
  };

  const formatDateMobile = () => {
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: "short",
      day: view === "day" || view === "team" ? "numeric" : undefined,
    };

    if (view === "week") {
      const startOfWeek = new Date(currentDate);
      startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);

      const startMonth = startOfWeek.toLocaleDateString("en-US", {
        month: "short",
      });
      const endMonth = endOfWeek.toLocaleDateString("en-US", {
        month: "short",
      });

      if (startMonth === endMonth) {
        return `${startMonth} ${startOfWeek.getDate()} - ${endOfWeek.getDate()}`;
      } else {
        return `${startMonth} ${startOfWeek.getDate()} - ${endMonth} ${endOfWeek.getDate()}`;
      }
    }

    return currentDate.toLocaleDateString("en-US", options);
  };

  const getViewLabel = (viewType: CalendarView) => {
    return viewType.charAt(0).toUpperCase() + viewType.slice(1);
  };

  return (
    <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
      <div className="flex items-center gap-2 sm:gap-3">
        <h2 className="ml-3 text-base font-semibold tracking-tight sm:ml-4 sm:text-lg">
          <span className="hidden md:inline">{formatDate()}</span>
          <span className="inline md:hidden">{formatDateMobile()}</span>
        </h2>
      </div>
      <div className="flex flex-col md:flex-row items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={onPrevious}
            className="h-9 w-9 bg-transparent"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            onClick={onToday}
            className="h-9 px-3 bg-transparent"
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={onNext}
            className="h-9 w-9 bg-transparent"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button
              variant="outline"
              className="h-9 w-full sm:w-auto bg-transparent"
            >
              <CalendarIcon className="h-4 w-4" />
              {getViewLabel(view)}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-32">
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
            <DropdownMenuItem onClick={() => onViewChange("team")}>
              <Users className="h-4 w-4" />
              Team
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onViewChange("list")}>
              <ListCollapse className="h-4 w-4" />
              List
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
