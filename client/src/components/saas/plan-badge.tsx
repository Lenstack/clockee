/**
 * Plan Badge Component
 *
 * Displays plan tier badge with appropriate styling.
 * Used in pricing cards, user profiles, and billing pages.
 *
 * Usage:
 *   <PlanBadge plan="pro" />
 *   <PlanBadge plan="enterprise" showDescription />
 *
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/plan-badge.tsx
 * TODO: Connect to real subscription data
 */

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Crown, Zap, Building, User } from "lucide-react";

type PlanName = "free" | "basic" | "pro" | "enterprise";

interface PlanBadgeProps {
  /** Plan tier name */
  plan: PlanName | string;
  /** Show plan description tooltip (default: false) */
  showDescription?: boolean;
  /** Custom className */
  className?: string;
  /** Icon size (default: "sm") */
  iconSize?: "sm" | "md" | "lg";
}

const planConfig: Record<
  string,
  {
    label: string;
    color: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  free: {
    label: "Free",
    color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    description: "Basic features for individuals",
    icon: User,
  },
  basic: {
    label: "Basic",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
    description: "Essential features for small teams",
    icon: Zap,
  },
  pro: {
    label: "Pro",
    color:
      "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
    description: "Advanced features for growing businesses",
    icon: Zap,
  },
  enterprise: {
    label: "Enterprise",
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
    description: "Full features for large organizations",
    icon: Building,
  },
};

export function PlanBadge({
  plan,
  showDescription = false,
  className = "",
  iconSize = "sm",
}: PlanBadgeProps) {
  const config = planConfig[plan.toLowerCase()] || {
    label: plan,
    color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    description: "Custom plan",
    icon: Crown,
  };

  const Icon = config.icon;
  const iconSizes = {
    sm: "w-3 h-3",
    md: "w-4 h-4",
    lg: "w-5 h-5",
  };

  const content = (
    <Badge
      variant="secondary"
      className={`gap-1.5 font-medium ${config.color} ${className}`}
    >
      <Icon className={iconSizes[iconSize]} />
      {config.label}
    </Badge>
  );

  if (showDescription) {
    return (
      <Tooltip>
        <TooltipTrigger className="inline-flex">{content}</TooltipTrigger>
        <TooltipContent>
          <p className="text-sm">{config.description}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}

/**
 * Plan Comparison Badge
 * Shows "Most Popular" or "Best Value" labels
 */
interface PlanHighlightBadgeProps {
  /** Highlight type */
  type: "popular" | "value" | "new";
  /** Custom className */
  className?: string;
}

export function PlanHighlightBadge({
  type,
  className = "",
}: PlanHighlightBadgeProps) {
  const config = {
    popular: {
      label: "Most Popular",
      color: "bg-gradient-to-r from-purple-500 to-pink-500 text-white",
    },
    value: {
      label: "Best Value",
      color: "bg-gradient-to-r from-green-500 to-teal-500 text-white",
    },
    new: {
      label: "New",
      color: "bg-gradient-to-r from-blue-500 to-cyan-500 text-white",
    },
  };

  return (
    <Badge
      variant="secondary"
      className={`text-xs font-semibold px-3 py-1 ${config[type].color} ${className}`}
    >
      {config[type].label}
    </Badge>
  );
}
