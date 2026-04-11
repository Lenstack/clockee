/**
 * Text Skeleton Component
 *
 * Multiple lines of text placeholders.
 *
 * Usage:
 *   <SkeletonText lines={3} gap="gap-2" />
 *
 * Phase 7 Task P7-T10 - Migrated from /old/src/components/skeleton/skeleton-text.tsx
 */

import { Skeleton } from "@/components/skeleton/skeleton";
import { cn } from "@/lib/utils";

interface SkeletonTextProps {
  /** Number of lines (default: 1) */
  lines?: number;
  /** Gap between lines (default: "gap-2") */
  gap?: string;
  /** Width of last line as percentage (default: 60%) */
  lastLineWidth?: string;
  /** Custom className */
  className?: string;
}

export function SkeletonText({
  lines = 1,
  gap = "gap-2",
  lastLineWidth = "60%",
  className,
}: SkeletonTextProps) {
  return (
    <div className={cn("space-y-2", gap, className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn(
            "h-4",
            i === lines - 1 && lines > 1 ? `w-[${lastLineWidth}]` : "w-full",
          )}
        />
      ))}
    </div>
  );
}
