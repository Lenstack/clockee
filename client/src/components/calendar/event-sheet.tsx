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

/**
 * EventSheet - Migrated from /old/src/components/calendar/event-sheet.tsx
 * Phase 7 Task P7-T08
 * TODO: Add full event details and editing capabilities
 */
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
        {/* TODO: Add event details, edit form, and delete actions */}
      </SheetContent>
    </Sheet>
  );
}
