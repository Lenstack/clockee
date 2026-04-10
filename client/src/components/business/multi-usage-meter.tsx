/**
 * Multi Usage Meter Component
 * 
 * Displays multiple usage bars for different metrics.
 * Used in billing pages for comprehensive usage overview.
 */

import { UsageMeter, type UsageMeterProps } from './usage-meter';
import { cn } from '@/lib/utils';

export interface UsageMetric {
  /** Metric name/label */
  label: string;
  /** Current usage */
  current: number;
  /** Maximum allowed */
  limit: number;
  /** Unit (e.g., "GB", "messages", "users") */
  unit?: string;
}

export interface MultiUsageMeterProps {
  /** Usage metrics to display */
  metrics: UsageMetric[];
  /** Title (optional) */
  title?: string;
  /** Custom className */
  className?: string;
  /** Billing cycle period */
  period?: string;
}

export function MultiUsageMeter({
  metrics,
  title,
  className = '',
  period,
}: MultiUsageMeterProps) {
  return (
    <div className={cn('space-y-4 p-4 rounded-lg border', className)}>
      {title && (
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold">{title}</h3>
          {period && (
            <span className="text-xs text-muted-foreground">{period}</span>
          )}
        </div>
      )}
      
      <div className="space-y-4">
        {metrics.map((metric, index) => (
          <UsageMeter
            key={index}
            label={metric.label}
            current={metric.current}
            limit={metric.limit}
            unit={metric.unit}
            showPercentage
          />
        ))}
      </div>
      
      {metrics.some(m => m.current >= m.limit * 0.9) && (
        <div className="mt-4 p-3 bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300 rounded-md text-sm">
          ⚠️ You're approaching your usage limits. Consider upgrading your plan.
        </div>
      )}
    </div>
  );
}

export default MultiUsageMeter;
