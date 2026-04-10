/**
 * Subscription Store
 * 
 * Manages subscription state including:
 * - Plan details (name, features, limits)
 * - Usage tracking (users, credits, API calls)
 * - Billing status (active, past_due, canceled, trialing)
 * - Billing period dates
 */

import { atom, computed } from 'nanostores';

/**
 * Plan tier names
 */
export type PlanName = 'free' | 'basic' | 'pro' | 'enterprise';

/**
 * Subscription status
 */
export type SubscriptionStatus =
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'trialing'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired';

/**
 * Plan limits structure
 */
export interface PlanLimits {
  users: number;
  credits: number;
  api_calls: number;
}

/**
 * Usage tracking structure
 */
export interface UsageMetrics {
  users: number;
  credits: number;
  api_calls: number;
}

/**
 * Billing period structure
 */
export interface BillingPeriod {
  start: Date;
  end: Date;
}

/**
 * Full subscription context
 */
export interface SubscriptionContext {
  /** Plan details */
  plan: {
    id: string;
    name: PlanName;
    features: string[];
    limits: PlanLimits;
  };
  /** Subscription status */
  status: SubscriptionStatus;
  /** Current usage */
  usage: UsageMetrics;
  /** Billing period dates */
  billingPeriod: BillingPeriod;
}

/**
 * Current subscription state
 */
export const $subscription = atom<SubscriptionContext | null>(null);

/**
 * Plan name (computed)
 */
export const $planName = computed($subscription, (sub) => sub?.plan.name ?? 'free');

/**
 * Subscription status (computed)
 */
export const $subscriptionStatus = computed(
  $subscription,
  (sub) => sub?.status ?? null
);

/**
 * Check if subscription is active (computed)
 */
export const $isActive = computed($subscription, (sub) =>
  sub?.status === 'active' || sub?.status === 'trialing'
);

/**
 * Features list (computed)
 */
export const $planFeatures = computed($subscription, (sub) => sub?.plan.features ?? []);

/**
 * Plan limits (computed)
 */
export const $planLimits = computed($subscription, (sub) => sub?.plan.limits ?? {
  users: 1,
  credits: 100,
  api_calls: 1000,
});

/**
 * Check if a feature is enabled
 * 
 * @param feature - Feature to check (e.g., 'ai_agents', 'team_calendar')
 * @returns true if feature is enabled
 */
export const isFeatureEnabled = (feature: string): boolean => {
  const sub = $subscription.get();
  return sub?.plan.features.includes(feature) ?? false;
};

/**
 * Get usage percentage for a metric
 * 
 * @param metric - Metric to check ('users', 'credits', 'api_calls')
 * @returns Percentage (0-100)
 */
export const getUsagePercentage = (
  metric: keyof UsageMetrics
): number => {
  const sub = $subscription.get();
  if (!sub) return 0;

  const limit = sub.plan.limits[metric] || 1;
  const usage = sub.usage[metric] || 0;

  return Math.min((usage / limit) * 100, 100);
};

/**
 * Check if usage is exceeded for any metric
 */
export const $isUsageExceeded = computed($subscription, (sub) => {
  if (!sub) return false;

  return (
    sub.usage.users > sub.plan.limits.users ||
    sub.usage.credits > sub.plan.limits.credits ||
    sub.usage.api_calls > sub.plan.limits.api_calls
  );
});

/**
 * Check if subscription meets plan requirement
 * 
 * @param requiredPlan - Minimum plan required
 * @returns true if current plan meets or exceeds requirement
 */
export const checkPlan = (requiredPlan: PlanName): boolean => {
  const sub = $subscription.get();
  if (!sub) return false;

  const planOrder: Record<PlanName, number> = {
    free: 0,
    basic: 1,
    pro: 2,
    enterprise: 3,
  };

  const currentPlanLevel = planOrder[sub.plan.name] ?? 0;
  const requiredPlanLevel = planOrder[requiredPlan] ?? 0;

  return currentPlanLevel >= requiredPlanLevel;
};

/**
 * Set subscription state
 * 
 * @param sub - Subscription context object
 */
export const setSubscription = (sub: SubscriptionContext | null) => {
  $subscription.set(sub);
};

/**
 * Clear subscription state
 */
export const clearSubscription = () => {
  $subscription.set(null);
};

/**
 * Update specific fields of subscription
 * 
 * @param updates - Partial subscription object
 */
export const updateSubscription = (updates: Partial<SubscriptionContext>) => {
  const current = $subscription.get();
  if (current) {
    $subscription.set({ ...current, ...updates });
  }
};

/**
 * Update usage metrics
 * 
 * @param usage - New usage values
 */
export const updateUsage = (usage: Partial<UsageMetrics>) => {
  const current = $subscription.get();
  if (current) {
    $subscription.set({
      ...current,
      usage: { ...current.usage, ...usage },
    });
  }
};
