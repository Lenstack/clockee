/**
 * Base Skeleton Component
 * 
 * Pulsing placeholder for loading states.
 * Uses Shadcn/ui skeleton with Tailwind animations.
 * 
 * Usage:
 *   <Skeleton className="h-4 w-48" />
 * 
 * Phase 7 Task P7-T10 - Migrated from /old/src/components/skeleton/skeleton.tsx
 */

import { cn } from '@/lib/utils';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Animation duration (default: 1.5s) */
  duration?: string;
}

export function Skeleton({ className, duration, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-muted',
        duration && `duration-${duration}`,
        className
      )}
      {...props}
    />
  );
}
