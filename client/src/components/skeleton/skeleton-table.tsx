/**
 * Table Skeleton Component
 * 
 * Table-shaped placeholder for loading data tables.
 * 
 * Usage:
 *   <SkeletonTable columns={5} rows={10} />
 * 
 * Phase 7 Task P7-T10 - Migrated from /old/src/components/skeleton/skeleton-table.tsx
 */

import { Skeleton } from './skeleton';

interface SkeletonTableProps {
  /** Number of columns (default: 5) */
  columns?: number;
  /** Number of rows (default: 10) */
  rows?: number;
  /** Show header row (default: true) */
  showHeader?: boolean;
  /** Custom className */
  className?: string;
}

export function SkeletonTable({
  columns = 5,
  rows = 10,
  showHeader = true,
  className,
}: SkeletonTableProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      {/* Header */}
      {showHeader && (
        <div className="flex gap-4 p-4 border-b">
          {Array.from({ length: columns }).map((_, i) => (
            <Skeleton key={i} className="h-4 flex-1" />
          ))}
        </div>
      )}

      {/* Rows */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="flex gap-4 p-4 border-b last:border-0"
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton
              key={colIndex}
              className="h-4 flex-1"
            />
          ))}
        </div>
      ))}
    </div>
  );
}
