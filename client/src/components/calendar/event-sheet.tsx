"use client";

import type { CalendarEvent } from "@/components/calendar/calendar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

interface EventSheetProps {
  event: CalendarEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EventSheet({ event, open, onOpenChange }: EventSheetProps) {
  if (!event) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <div
            className="mb-3 h-1 w-16 rounded-full"
            style={{ backgroundColor: event.color || "hsl(var(--primary))" }}
          />
          <SheetTitle className="text-xl font-semibold">
            {event.title}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Event details for {event.title}
          </SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
}
