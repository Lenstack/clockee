/**
 * Subscription Context
 * 
 * Provides subscription and billing context to all components.
 * Includes plan details, usage tracking, feature flags, and billing status.
 * 
 * Usage:
 *   <SubscriptionProvider>
 *     <YourApp />
 *   </SubscriptionProvider>
 * 
 *   const { subscription, isLoading, usage } = useSubscription();
 */

import { createContext, useContext, useEffect } from 'react';
import { useStore } from '@nanostores/react';
import type { dto } from '@/generated/client';
import {
  $subscription,
  setSubscription,
  type SubscriptionContext,
  type PlanName,
} from '@/stores/subscription.store';
import { useGetSubscription } from '@/hooks/use-subscribe';

/**
 * Context value shape
 */
export interface SubscriptionContextValue {
  /** Current subscription object (null if not set) */
  subscription: SubscriptionContext | null;
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
  /** Check if a feature is enabled for current plan */
  isFeatureEnabled: (feature: string) => boolean;
  /** Check if current plan meets minimum requirement */
  checkPlan: (requiredPlan: PlanName) => boolean;
  /** Get usage percentage for a metric */
  getUsagePercentage: (metric: 'users' | 'credits' | 'api_calls') => number;
  /** Check if any usage limit is exceeded */
  isUsageExceeded: boolean;
  /** Refresh subscription data */
  refresh: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

/**
 * Subscription Provider
 * 
 * Wraps the app and provides subscription context to all children.
 * Automatically fetches subscription data when organization changes.
 * Handles case where no subscription exists yet (defaults to free plan).
 */
export const SubscriptionProvider = ({
  children,
  organizationId,
}: {
  children: React.ReactNode;
  organizationId: string;
}) => {
  // Fetch subscription when org changes
  const {
    data: subData,
    isLoading,
    error,
    refetch,
  } = useGetSubscription(organizationId || undefined);

  // Update store when subscription data is fetched
  useEffect(() => {
    // Handle "not found" error - means no subscription yet, use free plan
    const isNotFoundError = error?.message?.includes('not_found') || 
                            error?.message?.includes('no rows in result set');
    
    if (isNotFoundError) {
      // No subscription exists - set default free plan
      setSubscription({
        plan: {
          id: 'free',
          name: 'free',
          features: [],
          limits: {
            users: 1,
            credits: 100,
            api_calls: 1000,
          },
        },
        status: 'active',
        usage: {
          users: 0,
          credits: 0,
          api_calls: 0,
        },
        billingPeriod: {
          start: new Date(),
          end: new Date(),
        },
      });
    } else if (subData && subData.subscription) {
      const sub = subData.subscription;
      setSubscription({
        plan: {
          id: sub.plan_id || '',
          name: 'free' as PlanName, // Default - would need to fetch from plan endpoint
          features: [],
          limits: {
            users: 1,
            credits: 100,
            api_calls: 1000,
          },
        },
        status: (sub.status as SubscriptionContext['status']) || 'active',
        usage: {
          users: 0,
          credits: 0,
          api_calls: 0,
        },
        billingPeriod: {
          start: sub.period_start ? new Date(sub.period_start) : new Date(),
          end: sub.period_end ? new Date(sub.period_end) : new Date(),
        },
      });
    }
  }, [subData, error]);

  const subscription = useStore($subscription);

  // Feature enabled check
  const isFeatureEnabled = (feature: string): boolean => {
    return subscription?.plan.features.includes(feature) ?? false;
  };

  // Plan hierarchy check
  const checkPlan = (requiredPlan: PlanName): boolean => {
    if (!subscription) return false;

    const planOrder: Record<PlanName, number> = {
      free: 0,
      basic: 1,
      pro: 2,
      enterprise: 3,
    };

    const currentPlanLevel =
      planOrder[subscription.plan.name] ?? planOrder.free;
    const requiredPlanLevel = planOrder[requiredPlan] ?? 0;

    return currentPlanLevel >= requiredPlanLevel;
  };

  // Usage percentage calculation
  const getUsagePercentage = (
    metric: 'users' | 'credits' | 'api_calls'
  ): number => {
    if (!subscription) return 0;
    const limit = subscription.plan.limits[metric] || 1;
    const usage = subscription.usage[metric] || 0;
    return Math.min((usage / limit) * 100, 100);
  };

  // Check if any usage limit is exceeded
  const isUsageExceeded = subscription
    ? subscription.usage.users > subscription.plan.limits.users ||
      subscription.usage.credits > subscription.plan.limits.credits ||
      subscription.usage.api_calls > subscription.plan.limits.api_calls
    : false;

  const value: SubscriptionContextValue = {
    subscription,
    isLoading,
    error,
    isFeatureEnabled,
    checkPlan,
    getUsagePercentage,
    isUsageExceeded,
    refresh: refetch,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};

/**
 * Use Subscription Context
 * 
 * @returns Subscription context value
 * 
 * @example
 * const { subscription, isFeatureEnabled, checkPlan } = useSubscription();
 * 
 * @throws Error if used outside of SubscriptionProvider
 */
export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};

/**
 * Convenience hook to check if a feature is enabled
 */
export const useFeatureEnabled = (feature: string) => {
  const { isFeatureEnabled } = useSubscription();
  return isFeatureEnabled(feature);
};

/**
 * Convenience hook to check if plan meets requirement
 */
export const useCheckPlan = (requiredPlan: PlanName) => {
  const { checkPlan } = useSubscription();
  return checkPlan(requiredPlan);
};

/**
 * Convenience hook to get usage percentage
 */
export const useUsagePercentage = (
  metric: 'users' | 'credits' | 'api_calls'
) => {
  const { getUsagePercentage } = useSubscription();
  return getUsagePercentage(metric);
};
