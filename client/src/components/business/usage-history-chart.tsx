/**
 * Usage History Chart Component
 *
 * Displays usage history over time with a chart.
 * Used in billing pages.
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface UsageDataPoint {
  /** Period label (e.g., "Jan", "Week 1") */
  label: string;
  /** Usage value */
  value: number;
  /** Limit for this period */
  limit?: number;
  /** Cost for this period */
  cost?: number;
}

export interface UsageHistoryChartProps {
  /** Usage data points */
  data: UsageDataPoint[];
  /** Chart title */
  title?: string;
  /** Chart description */
  description?: string;
  /** Unit (e.g., "GB", "messages") */
  unit?: string;
  /** Custom className */
  className?: string;
  /** Chart height */
  height?: number;
  /** Show limit line */
  showLimit?: boolean;
  /** Color for usage bars/line */
  color?: string;
}

export function UsageHistoryChart({
  data,
  title = "Usage History",
  description,
  unit = "",
  className = "",
  height = 200,
  showLimit = true,
  color = "bg-primary",
}: UsageHistoryChartProps) {
  const maxValue = Math.max(
    ...data.map((d) => Math.max(d.value, d.limit || 0)),
  );
  const chartHeight = height - 40; // Account for labels

  if (data.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground py-8">
            No usage data available
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>

      <CardContent>
        <div className="space-y-4">
          {/* Simple bar chart */}
          <div
            className="relative flex items-end gap-2 h-50 pt-8"
            style={{ minHeight: `${height}px` }}
          >
            {/* Grid lines */}
            <div className="absolute inset-0 pt-8">
              {[0, 25, 50, 75, 100].map((percent) => (
                <div
                  key={percent}
                  className="absolute w-full border-t border-border"
                  style={{ bottom: `${(percent / 100) * chartHeight}px` }}
                >
                  <span className="absolute -left-10 -top-3 text-xs text-muted-foreground">
                    {percent}%
                  </span>
                </div>
              ))}
            </div>

            {/* Bars */}
            {data.map((point, index) => {
              const barHeight = (point.value / maxValue) * chartHeight;
              const limitHeight = point.limit
                ? (point.limit / maxValue) * chartHeight
                : 0;

              return (
                <div
                  key={index}
                  className="relative flex-1 flex flex-col items-center group"
                >
                  {/* Usage bar */}
                  <div
                    className={cn(
                      "w-full rounded-t transition-all hover:opacity-80",
                      color,
                    )}
                    style={{
                      height: `${Math.max(barHeight, 4)}px`,
                      marginBottom: "4px",
                    }}
                  />

                  {/* Limit line indicator */}
                  {showLimit && point.limit && (
                    <div
                      className="absolute w-full border-t-2 border-dashed border-border"
                      style={{ bottom: `${limitHeight + 4}px` }}
                    />
                  )}

                  {/* Tooltip */}
                  <div className="absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity bg-popover text-popover-foreground p-2 rounded shadow-lg text-xs whitespace-nowrap z-10">
                    <div className="font-semibold">{point.label}</div>
                    <div>
                      {point.value.toLocaleString()} {unit}
                    </div>
                    {point.cost && (
                      <div className="text-muted-foreground">${point.cost}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Labels */}
          <div className="flex gap-2 pt-2">
            {data.map((point, index) => (
              <div
                key={index}
                className="flex-1 text-center text-xs text-muted-foreground truncate"
              >
                {point.label}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <div className={cn("w-3 h-3 rounded", color)} />
              <span>Usage</span>
            </div>
            {showLimit && (
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 border-t-2 border-dashed border-border" />
                <span>Limit</span>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default UsageHistoryChart;
