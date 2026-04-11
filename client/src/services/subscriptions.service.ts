/**
 * Subscriptions & Billing Service - Real Implementation
 *
 * Using Encore-generated TypeScript client.
 * Manages subscriptions, billing, usage, and payments.
 */

import { createServerApi } from "@/lib/encore-client";
import type { dto } from "@/generated/client";

export interface Subscription {
  id: string;
  plan?: string;
  status: "active" | "cancelled" | "past_due" | "trialing";
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
  trialEnd?: string;
}

export interface Usage {
  metric: string;
  current: number;
  limit: number;
  unit: string;
  periodStart: string;
  periodEnd: string;
}

export interface Invoice {
  id: string;
  amount: number;
  currency: string;
  status: "paid" | "pending" | "failed";
  createdAt: string;
  paidAt?: string;
  pdfUrl?: string;
}

export interface PaymentMethod {
  id: string;
  type: "card" | "bank_account";
  last4?: string;
  brand?: string;
  expMonth?: number;
  expYear?: number;
  isDefault: boolean;
}

export interface Plan {
  id: string;
  name: string;
  price?: number;
  interval?: "month" | "year";
  features?: string[];
  trialDays?: number;
}

export const subscriptionsService = {
  // ========== Subscription Management ==========

  async getSubscription(organizationId: string): Promise<Subscription | null> {
    try {
      const api = await createServerApi("private");
      // Try to get customer memberships which may contain subscription info
      const request: dto.GetCustomerMembershipsRequest = {
        organization_id: organizationId,
      };
      const response = await api.subscriptions.GetCustomerMemberships(
        organizationId,
        request,
      );

      if (response.memberships.length === 0) return null;

      const membership = response.memberships[0];
      return {
        id: membership.id,
        status: (membership.status as Subscription["status"]) || "active",
        currentPeriodStart: membership.current_period_start,
        currentPeriodEnd: membership.current_period_end,
        cancelAtPeriodEnd: membership.cancel_at_period_end,
      };
    } catch (error) {
      console.error("Failed to get subscription:", error);
      return null;
    }
  },

  async cancelSubscription(organizationId: string): Promise<void> {
    const api = await createServerApi("private");
    await api.subscriptions.CancelSubscription(organizationId);
  },

  async resumeSubscription(organizationId: string): Promise<void> {
    const api = await createServerApi("private");
    // Note: May need to use UpdateCustomerMembership instead
    console.log(
      "[Subscriptions] Resume not directly available, use update instead",
    );
  },

  // ========== Usage Tracking ==========

  async getUsage(organizationId: string): Promise<Usage[]> {
    try {
      const api = await createServerApi("private");
      const response = await api.usage.GetUsage({
        organization_id: organizationId,
      });
      return response.usage.map((u) => ({
        metric: u.metric,
        current: u.current,
        limit: u.limit,
        unit: u.unit,
        periodStart: u.period_start,
        periodEnd: u.period_end,
      }));
    } catch (error) {
      console.error("Failed to get usage:", error);
      return [];
    }
  },

  // ========== Invoices & Billing ==========

  async getInvoices(organizationId: string): Promise<Invoice[]> {
    try {
      const api = await createServerApi("private");
      const response = await api.subscriptions.GetInvoices(organizationId);
      return response.invoices.map((inv) => ({
        id: inv.id,
        amount: inv.amount,
        currency: inv.currency,
        status: (inv.status as Invoice["status"]) || "pending",
        createdAt: inv.created_at,
        paidAt: inv.paid_at,
        pdfUrl: inv.pdf_url,
      }));
    } catch (error) {
      console.error("Failed to get invoices:", error);
      return [];
    }
  },

  // ========== Plans ==========

  async getPlans(): Promise<Plan[]> {
    try {
      const api = await createServerApi("private");
      const response = await api.subscriptions.GetPlans();
      return response.plans.map((plan) => ({
        id: plan.id,
        name: plan.name,
        price: plan.price,
        interval: (plan.interval as "month" | "year") || "month",
        features: plan.features,
        trialDays: plan.trial_days,
      }));
    } catch (error) {
      console.error("Failed to get plans:", error);
      return [];
    }
  },

  // ========== Checkout / Portal Sessions ==========

  async createCheckoutSession(
    organizationId: string,
    planId?: string,
  ): Promise<{ url: string }> {
    const api = await createServerApi("private");
    const request: dto.CreateCheckoutSessionRequest = {
      ...(planId && { plan_id: planId }),
    };
    const response = await api.subscriptions.CreateCheckoutSession(
      organizationId,
      request,
    );
    return { url: response.url };
  },

  async createCustomerPortalSession(
    organizationId: string,
  ): Promise<{ url: string }> {
    const api = await createServerApi("private");
    const request: dto.CreateCustomerPortalSessionRequest = {};
    const response = await api.subscriptions.CreateCustomerPortalSession(
      organizationId,
      request,
    );
    return { url: response.url };
  },

  // ========== Customer Packages ==========

  async getPackages(organizationId: string) {
    const api = await createServerApi("private");
    const response = await api.subscriptions.GetPackages(organizationId);
    return response.packages;
  },

  async getCustomerPackages(organizationId: string) {
    const api = await createServerApi("private");
    const request: dto.GetCustomerPackagesRequest = {
      organization_id: organizationId,
    };
    const response = await api.customers.GetCustomerPackages(
      organizationId,
      request,
    );
    return response.packages;
  },
};

// Standalone function exports
export async function getSubscription(
  organizationId: string,
): Promise<Subscription | null> {
  return subscriptionsService.getSubscription(organizationId);
}

export async function getInvoices(organizationId: string): Promise<Invoice[]> {
  return subscriptionsService.getInvoices(organizationId);
}

export async function getPlans(): Promise<Plan[]> {
  return subscriptionsService.getPlans();
}

export async function createCheckoutSession(
  organizationId: string,
  planId?: string,
): Promise<{ url: string }> {
  return subscriptionsService.createCheckoutSession(organizationId, planId);
}

export async function createCustomerPortalSession(
  organizationId: string,
): Promise<{ url: string }> {
  return subscriptionsService.createCustomerPortalSession(organizationId);
}

export default subscriptionsService;
