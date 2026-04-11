/**
 * Multi-Usage Meter Component
 *
 * Displays all usage metrics (users, credits, API calls) in a single card.
 * Shows upgrade CTA when approaching or exceeding limits.
 *
 * Usage:
 *   <MultiUsageMeter
 *     usage={{ users: 8, credits: 750, api_calls: 5000 }}
 *     limits={{ users: 10, credits: 1000, api_calls: 10000 }}
 *     planName="pro"
 *   />
 *
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/multi-usage-meter.tsx
 * TODO: Connect to real usage and subscription services
 */

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UsageMeter } from "@/components/saas/usage-meter";
import { AlertCircle, ArrowUpCircle } from "lucide-react";

interface UsageMetrics {
  users: number;
  credits: number;
  api_calls: number;
}

interface PlanLimits {
  users: number;
  credits: number;
  api_calls: number;
}

type PlanName = "free" | "basic" | "pro" | "enterprise";

interface MultiUsageMeterProps {
  /** Current usage for all metrics */
  usage: UsageMetrics;
  /** Plan limits for all metrics */
  limits: PlanLimits;
  /** Current plan name */
  planName: PlanName;
  /** Show upgrade CTA (default: true) */
  showUpgradeCta?: boolean;
  /** Upgrade URL (optional) */
  upgradeUrl?: string;
  /** Custom className */
  className?: string;
}

export function MultiUsageMeter({
  usage,
  limits,
  planName,
  showUpgradeCta = true,
  upgradeUrl,
  className = "",
}: MultiUsageMeterProps) {
  // Check if any limit is exceeded
  const isUsersExceeded = usage.users > limits.users;
  const isCreditsExceeded = usage.credits > limits.credits;
  const isApiCallsExceeded = usage.api_calls > limits.api_calls;
  const isAnyExceeded =
    isUsersExceeded || isCreditsExceeded || isApiCallsExceeded;

  // Check if approaching limits (>80%)
  const usersPercentage = (usage.users / limits.users) * 100;
  const creditsPercentage = (usage.credits / limits.credits) * 100;
  const apiCallsPercentage = (usage.api_calls / limits.api_calls) * 100;
  const isApproachingLimit =
    usersPercentage > 80 || creditsPercentage > 80 || apiCallsPercentage > 80;

  // Get plan display name
  const getPlanDisplayName = (name: PlanName) => {
    const names: Record<PlanName, string> = {
      free: "Free",
      basic: "Basic",
      pro: "Pro",
      enterprise: "Enterprise",
    };
    return names[name] || name;
  };

  return (
    <Card
      className={`border-2 ${isAnyExceeded ? "border-red-200 bg-red-50" : isApproachingLimit ? "border-yellow-200 bg-yellow-50" : ""} ${className}`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold">
              {isAnyExceeded && (
                <AlertCircle className="inline-block w-5 h-5 mr-2 text-red-500" />
              )}
              Usage Overview
            </CardTitle>
            <CardDescription className="mt-1">
              {getPlanDisplayName(planName)} Plan
              {isAnyExceeded && (
                <span className="ml-2 text-red-500 font-medium">
                  Limit exceeded
                </span>
              )}
            </CardDescription>
          </div>
          {showUpgradeCta && (
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                if (upgradeUrl) {
                  window.location.href = upgradeUrl;
                }
              }}
              className="gap-2"
            >
              <ArrowUpCircle className="w-4 h-4" />
              Upgrade Plan
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <UsageMeter
          label="Users"
          used={usage.users}
          limit={limits.users}
          unit="users"
          warningThreshold={80}
          criticalThreshold={95}
        />
        <UsageMeter
          label="Credits"
          used={usage.credits}
          limit={limits.credits}
          unit="credits"
          warningThreshold={80}
          criticalThreshold={95}
        />
        <UsageMeter
          label="API Calls"
          used={usage.api_calls}
          limit={limits.api_calls}
          unit="calls"
          warningThreshold={80}
          criticalThreshold={95}
        />
      </CardContent>
    </Card>
  );
}
