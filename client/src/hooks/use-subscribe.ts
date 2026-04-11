/**
 * Subscribe Hook
 *
 * Manages subscription state and plan selection.
 * Placeholder for backend integration.
 */

"use client";

import { useState, useCallback } from "react";
import { toast } from "sonner";
import type { PlanName } from "@/components/business/plan-badge";

export interface PlanDetails {
  id: string;
  name: PlanName;
  price: number;
  interval: "month" | "year";
  features: string[];
}

export function useSubscribe() {
  const [selectedPlan, setSelectedPlan] = useState<PlanName | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const selectPlan = useCallback((plan: PlanName) => {
    setSelectedPlan(plan);
  }, []);

  const openUpgradeModal = useCallback(() => {
    setIsUpgradeModalOpen(true);
  }, []);

  const closeUpgradeModal = useCallback(() => {
    setIsUpgradeModalOpen(false);
    setSelectedPlan(null);
  }, []);

  const upgrade = useCallback(
    async (plan: PlanName) => {
      setIsLoading(true);
      try {
        // TODO: Replace with actual API call
        // await upgradeSubscription(plan);

        await new Promise((resolve) => setTimeout(resolve, 1000));

        toast.success("Plan upgraded successfully!");
        closeUpgradeModal();
      } catch (error) {
        console.error("Failed to upgrade:", error);
        toast.error("Failed to upgrade plan. Please try again.");
      } finally {
        setIsLoading(false);
      }
    },
    [closeUpgradeModal],
  );

  const downgrade = useCallback(async (plan: PlanName) => {
    setIsLoading(true);
    try {
      // TODO: Replace with actual API call
      // await downgradeSubscription(plan);

      await new Promise((resolve) => setTimeout(resolve, 1000));

      toast.success("Plan downgraded successfully!");
    } catch (error) {
      console.error("Failed to downgrade:", error);
      toast.error("Failed to downgrade plan. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const cancelSubscription = useCallback(async () => {
    setIsLoading(true);
    try {
      // TODO: Replace with actual API call
      // await cancelSubscription();

      await new Promise((resolve) => setTimeout(resolve, 1000));

      toast.success(
        "Subscription cancelled. Access until end of billing period.",
      );
    } catch (error) {
      console.error("Failed to cancel:", error);
      toast.error("Failed to cancel subscription. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    selectedPlan,
    isLoading,
    isUpgradeModalOpen,
    selectPlan,
    openUpgradeModal,
    closeUpgradeModal,
    upgrade,
    downgrade,
    cancelSubscription,
  };
}

export default useSubscribe;
