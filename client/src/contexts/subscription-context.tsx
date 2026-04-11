/**
 * Subscription Context
 *
 * Phase 8: Subscription state provider
 * Provides subscription data and tier information
 *
 * TODO: Connect to real subscription API
 * TODO: Add subscription management
 */

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from "react";

export type SubscriptionTier = "free" | "starter" | "pro" | "enterprise";

export interface Subscription {
  tier: SubscriptionTier;
  status: "active" | "trialing" | "cancelled" | "past_due";
  currentPeriodEnd: string;
  features: string[];
  seats: number;
  nextBillingAmount?: number;
  cancelAtPeriodEnd: boolean;
}

export interface SubscriptionContextValue {
  subscription: Subscription | null;
  isLoading: boolean;
  error: Error | null;
  upgradeTier: (tier: SubscriptionTier) => Promise<void>;
  cancelSubscription: () => Promise<void>;
  hasFeature: (feature: string) => boolean;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(
  undefined,
);

// Mock subscription for UI testing
// TODO: Remove when implementing real API
const MOCK_SUBSCRIPTION: Subscription = {
  tier: "pro",
  status: "active",
  currentPeriodEnd: new Date(Date.now() + 2592000000).toISOString(), // 30 days
  features: [
    "ai-agents",
    "advanced-scheduling",
    "team-collaboration",
    "api-access",
  ],
  seats: 5,
  nextBillingAmount: 99,
  cancelAtPeriodEnd: false,
};

export interface SubscriptionProviderProps {
  children: ReactNode;
  organizationId?: string;
}

/**
 * Subscription provider component
 *
 * @param props - Provider props
 * @returns Context provider
 */
export function SubscriptionProvider({
  children,
  organizationId,
}: SubscriptionProviderProps) {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Load subscription on mount
  // TODO: Replace with real API call
  React.useEffect(() => {
    async function loadSubscription() {
      try {
        // TODO: Replace with real API call
        // const api = await createServerApi("private");
        // const sub = await api.billing.GetSubscription(organizationId);

        // Mock delay
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Use mock subscription
        setSubscription(MOCK_SUBSCRIPTION);
      } catch (err) {
        setError(
          err instanceof Error ? err : new Error("Failed to load subscription"),
        );
      } finally {
        setIsLoading(false);
      }
    }

    if (organizationId) {
      loadSubscription();
    } else {
      setSubscription(MOCK_SUBSCRIPTION);
      setIsLoading(false);
    }
  }, [organizationId]);

  const upgradeTier = useCallback(
    async (tier: SubscriptionTier) => {
      // TODO: Replace with real API call
      // const api = await createServerApi("private");
      // await api.billing.UpgradeSubscription(organizationId, tier);

      console.log("[MOCK] Upgrading to tier:", tier);

      setSubscription((prev) =>
        prev
          ? {
              ...prev,
              tier,
              status: "active",
            }
          : null,
      );
    },
    [organizationId],
  );

  const cancelSubscription = useCallback(async () => {
    // TODO: Replace with real API call
    // const api = await createServerApi("private");
    // await api.billing.CancelSubscription(organizationId);

    console.log("[MOCK] Cancelling subscription");

    setSubscription((prev) =>
      prev
        ? {
            ...prev,
            cancelAtPeriodEnd: true,
          }
        : null,
    );
  }, [organizationId]);

  const hasFeature = useCallback(
    (feature: string) => {
      if (!subscription) return false;
      return subscription.features.includes(feature);
    },
    [subscription],
  );

  const value: SubscriptionContextValue = {
    subscription,
    isLoading,
    error,
    upgradeTier,
    cancelSubscription,
    hasFeature,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

/**
 * Use subscription context hook
 *
 * @returns Subscription context value
 */
export function useSubscription(): SubscriptionContextValue {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error("useSubscription must be used within SubscriptionProvider");
  }
  return context;
}
