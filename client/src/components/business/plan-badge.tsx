/**
 * Plan Badge Component
 * 
 * Displays plan tier badge with appropriate styling.
 * Used in pricing cards, user profiles, and billing pages.
 */

import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Crown, Zap, Building, User } from 'lucide-react';
import type { ReactNode } from 'react';

export type PlanName = 'free' | 'basic' | 'pro' | 'enterprise';

export interface PlanBadgeProps {
  /** Plan tier name */
  plan: PlanName | string;
  /** Show plan description tooltip */
  showDescription?: boolean;
  /** Custom className */
  className?: string;
  /** Icon size */
  iconSize?: 'sm' | 'md' | 'lg';
}

const planConfig: Record<string, { label: string; color: string; description: string; icon: ReactNode }> = {
  free: {
    label: 'Free',
    color: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    description: 'Basic features for individuals',
    icon: <User className="w-3 h-3" />,
  },
  basic: {
    label: 'Basic',
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
    description: 'Essential features for small teams',
    icon: <Zap className="w-3 h-3" />,
  },
  pro: {
    label: 'Pro',
    color: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
    description: 'Advanced features for growing businesses',
    icon: <Zap className="w-3 h-3" />,
  },
  enterprise: {
    label: 'Enterprise',
    color: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
    description: 'Full features for large organizations',
    icon: <Building className="w-3 h-3" />,
  },
};

export function PlanBadge({
  plan,
  showDescription = false,
  className = '',
  iconSize = 'sm',
}: PlanBadgeProps) {
  const config = planConfig[plan.toLowerCase()] || {
    label: plan,
    color: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    description: 'Custom plan',
    icon: <Crown className="w-3 h-3" />,
  };

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  const badgeContent = (
    <Badge
      variant="secondary"
      className={`gap-1.5 font-medium ${config.color} ${className}`}
    >
      {config.icon}
      {config.label}
    </Badge>
  );

  if (showDescription) {
    return (
      <Tooltip>
        <TooltipTrigger className="inline-flex">{badgeContent}</TooltipTrigger>
        <TooltipContent>
          <p className="text-sm">{config.description}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return badgeContent;
}

/**
 * Plan Highlight Badge
 * Shows "Most Popular" or "Best Value" labels
 */
export interface PlanHighlightBadgeProps {
  /** Highlight type */
  type: 'popular' | 'value' | 'new';
  /** Custom className */
  className?: string;
}

export function PlanHighlightBadge({ type, className = '' }: PlanHighlightBadgeProps) {
  const config = {
    popular: {
      label: 'Most Popular',
      color: 'bg-gradient-to-r from-purple-500 to-pink-500 text-white',
    },
    value: {
      label: 'Best Value',
      color: 'bg-gradient-to-r from-green-500 to-teal-500 text-white',
    },
    new: {
      label: 'New',
      color: 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white',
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

export default PlanBadge;
