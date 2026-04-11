/**
 * Subscriptions & Billing Hooks - Real Implementation
 *
 * TanStack Query hooks for subscriptions, billing, and usage.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { subscriptionsService } from "@/services/subscriptions.service";

// ============================================================================
// Current Subscription
// ============================================================================

export function useCurrentSubscription() {
  return useQuery({
    queryKey: ["subscriptions", "current"],
    queryFn: subscriptionsService.getCurrentSubscription,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// ============================================================================
// Upgrade Subscription
// ============================================================================

export function useUpgradeSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (planId: string) =>
      subscriptionsService.upgradeSubscription(planId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions", "current"] });
      queryClient.invalidateQueries({ queryKey: ["subscriptions", "plans"] });
      toast.success("Subscription upgraded!", {
        description: `You're now on the ${data.plan} plan`,
      });
    },
    onError: (error: any) => {
      toast.error("Failed to upgrade subscription", {
        description: error.message || "Please try again",
      });
    },
  });
}

// ============================================================================
// Downgrade Subscription
// ============================================================================

export function useDowngradeSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (planId: string) =>
      subscriptionsService.downgradeSubscription(planId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions", "current"] });
      toast.success("Subscription downgraded", {
        description: `Change will take effect at next billing period`,
      });
    },
    onError: (error: any) => {
      toast.error("Failed to downgrade subscription", {
        description: error.message || "Please try again",
      });
    },
  });
}

// ============================================================================
// Cancel Subscription
// ============================================================================

export function useCancelSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => subscriptionsService.cancelSubscription(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions", "current"] });
      toast.success("Subscription cancelled", {
        description: "Access continues until end of billing period",
      });
    },
    onError: (error: any) => {
      toast.error("Failed to cancel subscription", {
        description: error.message || "Please try again",
      });
    },
  });
}

// ============================================================================
// Resume Subscription
// ============================================================================

export function useResumeSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => subscriptionsService.resumeSubscription(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions", "current"] });
      toast.success("Subscription resumed");
    },
    onError: (error: any) => {
      toast.error("Failed to resume subscription", {
        description: error.message || "Please try again",
      });
    },
  });
}

// ============================================================================
// Usage
// ============================================================================

export function useUsage(period?: string) {
  return useQuery({
    queryKey: ["subscriptions", "usage", period],
    queryFn: () => subscriptionsService.getUsage(period),
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 60000, // Poll every minute
  });
}

export function useUsageHistory(months = 6) {
  return useQuery({
    queryKey: ["subscriptions", "usage-history", months],
    queryFn: () => subscriptionsService.getUsageHistory(months),
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================================================
// Invoices
// ============================================================================

export function useInvoices(limit = 12) {
  return useQuery({
    queryKey: ["subscriptions", "invoices", limit],
    queryFn: () => subscriptionsService.getInvoices(limit),
    staleTime: 5 * 60 * 1000,
  });
}

export function useDownloadInvoice() {
  return useMutation({
    mutationFn: (invoiceId: string) =>
      subscriptionsService.downloadInvoice(invoiceId),
    onSuccess: (blob, invoiceId) => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${invoiceId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Invoice downloaded");
    },
    onError: (error: any) => {
      toast.error("Failed to download invoice", {
        description: error.message || "Please try again",
      });
    },
  });
}

// ============================================================================
// Payment Methods
// ============================================================================

export function usePaymentMethods() {
  return useQuery({
    queryKey: ["subscriptions", "payment-methods"],
    queryFn: subscriptionsService.getPaymentMethods,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRemovePaymentMethod() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => subscriptionsService.removePaymentMethod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["subscriptions", "payment-methods"],
      });
      toast.success("Payment method removed");
    },
    onError: (error: any) => {
      toast.error("Failed to remove payment method", {
        description: error.message || "Please try again",
      });
    },
  });
}

export function useSetDefaultPaymentMethod() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      subscriptionsService.setDefaultPaymentMethod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["subscriptions", "payment-methods"],
      });
      toast.success("Default payment method updated");
    },
    onError: (error: any) => {
      toast.error("Failed to update payment method", {
        description: error.message || "Please try again",
      });
    },
  });
}

// ============================================================================
// Available Plans
// ============================================================================

export function useAvailablePlans() {
  return useQuery({
    queryKey: ["subscriptions", "plans"],
    queryFn: subscriptionsService.getAvailablePlans,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

// ============================================================================
// Billing Portal
// ============================================================================

export function useBillingPortal() {
  return useMutation({
    mutationFn: () => subscriptionsService.getBillingPortalUrl(),
    onSuccess: (data) => {
      // Open billing portal in new tab
      window.open(data.url, "_blank");
      toast.success("Opening billing portal...");
    },
    onError: (error: any) => {
      toast.error("Failed to open billing portal", {
        description: error.message || "Please try again",
      });
    },
  });
}

// ============================================================================
// Combined Hook
// ============================================================================

export function useSubscriptionManager() {
  const { data: subscription, isLoading: subLoading } =
    useCurrentSubscription();
  const { data: plans, isLoading: plansLoading } = useAvailablePlans();
  const { data: usage, isLoading: usageLoading } = useUsage();
  const { data: invoices, isLoading: invoicesLoading } = useInvoices(6);

  const isTrial = subscription?.status === "trialing";
  const isActive = subscription?.status === "active";
  const isPastDue = subscription?.status === "past_due";
  const isCancelled = subscription?.cancelAtPeriodEnd;

  return {
    subscription,
    plans,
    usage,
    invoices,
    isLoading: subLoading || plansLoading || usageLoading || invoicesLoading,
    isTrial,
    isActive,
    isPastDue,
    isCancelled,
  };
}

export default {
  useCurrentSubscription,
  useUpgradeSubscription,
  useDowngradeSubscription,
  useCancelSubscription,
  useResumeSubscription,
  useUsage,
  useUsageHistory,
  useInvoices,
  useDownloadInvoice,
  usePaymentMethods,
  useRemovePaymentMethod,
  useSetDefaultPaymentMethod,
  useAvailablePlans,
  useBillingPortal,
  useSubscriptionManager,
};
