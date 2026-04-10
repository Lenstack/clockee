/**
 * Usage Meter Component
 * 
 * Displays usage progress bar with percentage.
 * Used in billing pages and dashboard stats.
 */

import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

export interface UsageMeterProps {
  /** Current usage value */
  current: number;
  /** Maximum allowed usage */
  limit: number;
  /** Label (optional) */
  label?: string;
  /** Unit (optional, e.g., "GB", "messages") */
  unit?: string;
  /** Show percentage text */
  showPercentage?: boolean;
  /** Custom className */
  className?: string;
  /** Color variant */
  variant?: 'default' | 'warning' | 'danger';
}

export function UsageMeter({
  current,
  limit,
  label,
  unit = '',
  showPercentage = true,
  className = '',
  variant = 'default',
}: UsageMeterProps) {
  const percentage = Math.min((current / limit) * 100, 100);
  const remaining = limit - current;
  
  const variantColors = {
    default: 'bg-primary',
    warning: 'bg-amber-500',
    danger: 'bg-red-500',
  };

  const getVariant = () => {
    if (percentage >= 90) return 'danger';
    if (percentage >= 75) return 'warning';
    return 'default';
  };

  const activeVariant = variant === 'default' ? getVariant() : variant;

  return (
    <div className={cn('space-y-2', className)}>
      {label && (
        <div className="flex justify-between text-sm">
          <span className="font-medium">{label}</span>
          {showPercentage && (
            <span className="text-muted-foreground">
              {Math.round(percentage)}%
            </span>
          )}
        </div>
      )}
      
      <Progress
        value={percentage}
        className={cn('h-2', variantColors[activeVariant])}
      />
      
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          {current.toLocaleString()} {unit}
        </span>
        <span>
          {remaining > 0 
            ? `${remaining.toLocaleString()} ${unit} remaining`
            : 'Limit reached'
          }
        </span>
      </div>
    </div>
  );
}

export default UsageMeter;
