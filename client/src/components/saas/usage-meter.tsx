/**
 * Usage Meter Component
 *
 * Displays usage progress for a specific metric (users, credits, API calls).
 * Shows percentage, current usage, and limit.
 *
 * Usage:
 *   <UsageMeter
 *     label="Credits"
 *     used={750}
 *     limit={1000}
 *     unit="credits"
 *   />
 *
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/usage-meter.tsx
 * TODO: Connect to real usage tracking service
 */

import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface UsageMeterProps {
  /** Metric label (e.g., "Credits", "Users", "API Calls") */
  label: string;
  /** Current usage amount */
  used: number;
  /** Maximum limit */
  limit: number;
  /** Unit for display (e.g., "credits", "users", "calls") */
  unit?: string;
  /** Show percentage text (default: true) */
  showPercentage?: boolean;
  /** Show limit text (default: true) */
  showLimit?: boolean;
  /** Custom className */
  className?: string;
  /** Tooltip description (optional) */
  description?: string;
  /** Warning threshold percentage (default: 80%) */
  warningThreshold?: number;
  /** Critical threshold percentage (default: 95%) */
  criticalThreshold?: number;
}

export function UsageMeter({
  label,
  used,
  limit,
  unit = "",
  showPercentage = true,
  showLimit = true,
  className = "",
  description,
  warningThreshold = 80,
  criticalThreshold = 95,
}: UsageMeterProps) {
  // Calculate percentage (capped at 100)
  const percentage = Math.min((used / limit) * 100, 100);
  const isExceeded = used > limit;
  const isWarning =
    percentage >= warningThreshold && percentage < criticalThreshold;
  const isCritical = percentage >= criticalThreshold;

  // Determine color based on usage level
  const getProgressColor = () => {
    if (isExceeded || isCritical) return "bg-red-500";
    if (isWarning) return "bg-yellow-500";
    return "bg-green-500";
  };

  const formatValue = (value: number) => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return value.toString();
  };

  const content = (
    <div className={`space-y-2 ${className}`}>
      {/* Header with label and percentage */}
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-muted-foreground">{label}</span>
        {showPercentage && (
          <span
            className={`font-medium ${isCritical || isExceeded ? "text-red-500" : ""}`}
          >
            {percentage.toFixed(0)}%
          </span>
        )}
      </div>

      {/* Progress bar */}
      <Progress value={percentage} className={`h-2 ${getProgressColor()}`} />

      {/* Usage details */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {formatValue(used)} {unit}
          {isExceeded && (
            <span className="ml-1 text-red-500 font-medium">(exceeded)</span>
          )}
        </span>
        {showLimit && (
          <span>
            of {formatValue(limit)} {unit}
          </span>
        )}
      </div>
    </div>
  );

  // Wrap with tooltip if description provided
  if (description) {
    return (
      <Tooltip>
        <TooltipTrigger className="w-full">{content}</TooltipTrigger>
        <TooltipContent>
          <p className="text-sm">{description}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}
