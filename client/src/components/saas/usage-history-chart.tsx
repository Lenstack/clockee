/**
 * Usage History Chart
 *
 * Displays usage trends over time for credits, API calls, or users.
 * Shows projection to end of billing period.
 *
 * Usage:
 *   <UsageHistoryChart
 *     data={usageData}
 *     metric="credits"
 *     limit={1000}
 *     billingPeriodEnd={new Date()}
 *   />
 *
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/usage-history-chart.tsx
 * TODO: Connect to real usage analytics service
 */

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { AlertCircle, TrendingUp } from "lucide-react";

interface UsageDataPoint {
  date: string;
  value: number;
}

interface UsageHistoryChartProps {
  /** Historical usage data */
  data: UsageDataPoint[];
  /** Metric type (credits, api_calls, users) */
  metric: "credits" | "api_calls" | "users";
  /** Plan limit for this metric */
  limit: number;
  /** Billing period end date */
  billingPeriodEnd: Date;
  /** Days remaining in billing period */
  daysRemaining: number;
  /** Custom className */
  className?: string;
}

export function UsageHistoryChart({
  data,
  metric,
  limit,
  billingPeriodEnd,
  daysRemaining,
  className = "",
}: UsageHistoryChartProps) {
  // Calculate projection to end of period
  const currentValue = data[data.length - 1]?.value || 0;
  const avgDailyUsage = currentValue / Math.max(data.length, 1);
  const projectedUsage = avgDailyUsage * (data.length + daysRemaining);
  const willExceed = projectedUsage > limit;

  // Get metric display name
  const metricNames = {
    credits: "Credits",
    api_calls: "API Calls",
    users: "Users",
  };

  // Simple bar chart visualization
  const maxvalue = Math.max(limit, ...data.map((d) => d.value), projectedUsage);
  const getBarHeight = (value: number) => (value / maxvalue) * 100;

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold">
              Usage History
            </CardTitle>
            <CardDescription className="mt-1">
              {metricNames[metric]} over time
            </CardDescription>
          </div>
          {willExceed && (
            <div className="flex items-center gap-2 text-red-500">
              <AlertCircle className="w-5 h-5" />
              <span className="text-sm font-medium">
                Projected to exceed limit
              </span>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Simple bar chart */}
        <div className="h-48 flex items-end gap-1 mb-4">
          {data.map((point, index) => {
            const height = getBarHeight(point.value);

            return (
              <div
                key={index}
                className={`flex-1 rounded-t ${
                  point.value > limit * 0.9
                    ? "bg-red-500"
                    : point.value > limit * 0.7
                      ? "bg-yellow-500"
                      : "bg-green-500"
                }`}
                style={{ height: `${height}%` }}
                title={`${point.date}: ${point.value} ${metric}`}
              />
            );
          })}
          {/* Projection bar */}
          {daysRemaining > 0 && (
            <div
              className="flex-1 border-2 border-dashed border-gray-400 rounded-t"
              style={{ height: `${getBarHeight(projectedUsage)}%` }}
              title={`Projected: ${Math.round(projectedUsage)} ${metric}`}
            />
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-muted-foreground">Current Usage</div>
            <div className="text-2xl font-bold">
              {currentValue.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-muted-foreground">Daily Average</div>
            <div className="text-2xl font-bold">
              {Math.round(avgDailyUsage).toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-muted-foreground">Projected Total</div>
            <div
              className={`text-2xl font-bold ${willExceed ? "text-red-500" : ""}`}
            >
              {Math.round(projectedUsage).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Projection info */}
        {daysRemaining > 0 && (
          <div className="mt-4 p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-2 text-sm">
              <TrendingUp className="w-4 h-4" />
              <span>
                At current rate, you'll use{" "}
                <strong>{Math.round(projectedUsage).toLocaleString()}</strong>{" "}
                {metric} by {billingPeriodEnd.toLocaleDateString()}
              </span>
            </div>
            {willExceed && (
              <div className="mt-2 text-red-500 text-sm font-medium">
                This exceeds your limit of {limit.toLocaleString()}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
