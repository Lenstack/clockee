import { cn } from "@/lib/utils";

/**
 * CurrentTimeIndicator - Helper component for calendar views
 * Migrated from /old/src/components/calendar/current-time-indicator.tsx
 * Phase 7 Task P7-T08
 */
export function CurrentTimeIndicator() {
  const getCurrentTimePosition = () => {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const hourHeight = 64; // px per hour
    const top = (hours * 60 + minutes) * (hourHeight / 60);
    return top;
  };

  return (
    <div
      className={cn(
        "pointer-events-none absolute left-0 right-0 z-20 flex items-center",
      )}
      style={{
        top: `${getCurrentTimePosition()}px`,
      }}
    >
      <div className="absolute -left-1 h-2 w-2 rounded-full bg-destructive" />
      <div className="h-px flex-1 bg-destructive" />
    </div>
  );
}
