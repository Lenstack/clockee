/**
 * Card Skeleton Component
 * 
 * Card-shaped placeholder for loading content cards.
 * 
 * Usage:
 *   <SkeletonCard showImage={true} />
 * 
 * Phase 7 Task P7-T10 - Migrated from /old/src/components/skeleton/skeleton-card.tsx
 */

import { Skeleton } from './skeleton';
import { SkeletonText } from './skeleton-text';

interface SkeletonCardProps {
  /** Show image placeholder at top */
  showImage?: boolean;
  /** Number of text lines */
  lines?: number;
  /** Show button placeholder at bottom */
  showButton?: boolean;
  /** Custom className */
  className?: string;
}

export function SkeletonCard({
  showImage = false,
  lines = 3,
  showButton = false,
  className,
}: SkeletonCardProps) {
  return (
    <div className={`rounded-lg border p-6 space-y-4 ${className}`}>
      {showImage && <Skeleton className="h-48 w-full rounded-md" />}
      
      <Skeleton className="h-6 w-32" />
      
      <SkeletonText lines={lines} />
      
      {showButton && <Skeleton className="h-10 w-full" />}
    </div>
  );
}
