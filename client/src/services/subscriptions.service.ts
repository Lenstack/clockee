/**
 * Subscriptions & Billing Service - Real Implementation
 * 
 * Using Encore-generated TypeScript client.
 * Manages subscriptions, billing, usage, and payments.
 */

import { createServerApi } from '@/lib/encore-client';

export interface Subscription {
  id: string;
  plan: 'free' | 'basic' | 'pro' | 'enterprise';
  status: 'active' | 'cancelled' | 'past_due' | 'trialing';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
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
  status: 'paid' | 'pending' | 'failed';
  createdAt: string;
  paidAt?: string;
  pdfUrl?: string;
}

export interface PaymentMethod {
  id: string;
  type: 'card' | 'bank_account';
  last4?: string;
  brand?: string;
  expMonth?: number;
  expYear?: number;
  isDefault: boolean;
}

export interface Plan {
  id: string;
  name: string;
  price: number;
  interval: 'month' | 'year';
  features: string[];
  trialDays?: number;
}

export const subscriptionsService = {
  // ========== Subscription Management ==========

  async getCurrentSubscription(): Promise<Subscription | null> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetCurrentSubscription();
    if (!response.subscription) return null;
    return {
      id: response.subscription.id,
      plan: response.subscription.plan as Subscription['plan'],
      status: response.subscription.status as Subscription['status'],
      currentPeriodStart: response.subscription.current_period_start,
      currentPeriodEnd: response.subscription.current_period_end,
      cancelAtPeriodEnd: response.subscription.cancel_at_period_end,
      trialEnd: response.subscription.trial_end,
    };
  },

  async upgradeSubscription(planId: string): Promise<Subscription> {
    const api = await createServerApi('private');
    const response = await api.authentication.UpgradeSubscription({ plan_id: planId });
    return {
      id: response.subscription.id,
      plan: response.subscription.plan as Subscription['plan'],
      status: response.subscription.status as Subscription['status'],
      currentPeriodStart: response.subscription.current_period_start,
      currentPeriodEnd: response.subscription.current_period_end,
      cancelAtPeriodEnd: response.subscription.cancel_at_period_end,
      trialEnd: response.subscription.trial_end,
    };
  },

  async downgradeSubscription(planId: string): Promise<Subscription> {
    const api = await createServerApi('private');
    const response = await api.authentication.DowngradeSubscription({ plan_id: planId });
    return {
      id: response.subscription.id,
      plan: response.subscription.plan as Subscription['plan'],
      status: response.subscription.status as Subscription['status'],
      currentPeriodStart: response.subscription.current_period_start,
      currentPeriodEnd: response.subscription.current_period_end,
      cancelAtPeriodEnd: response.subscription.cancel_at_period_end,
      trialEnd: response.subscription.trial_end,
    };
  },

  async cancelSubscription(): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.CancelSubscription();
  },

  async resumeSubscription(): Promise<Subscription> {
    const api = await createServerApi('private');
    const response = await api.authentication.ResumeSubscription();
    return {
      id: response.subscription.id,
      plan: response.subscription.plan as Subscription['plan'],
      status: response.subscription.status as Subscription['status'],
      currentPeriodStart: response.subscription.current_period_start,
      currentPeriodEnd: response.subscription.current_period_end,
      cancelAtPeriodEnd: response.subscription.cancel_at_period_end,
      trialEnd: response.subscription.trial_end,
    };
  },

  // ========== Usage Tracking ==========

  async getUsage(period?: string): Promise<Usage[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetUsage({ period });
    return response.usage.map(u => ({
      metric: u.metric,
      current: u.current,
      limit: u.limit,
      unit: u.unit,
      periodStart: u.period_start,
      periodEnd: u.period_end,
    }));
  },

  async getUsageHistory(months = 6): Promise<Usage[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetUsageHistory({ months });
    return response.history.map(u => ({
      metric: u.metric,
      current: u.current,
      limit: u.limit,
      unit: u.unit,
      periodStart: u.period_start,
      periodEnd: u.period_end,
    }));
  },

  // ========== Invoices & Billing ==========

  async getInvoices(limit = 12): Promise<Invoice[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetInvoices({ limit });
    return response.invoices.map(inv => ({
      id: inv.id,
      amount: inv.amount,
      currency: inv.currency,
      status: inv.status as Invoice['status'],
      createdAt: inv.created_at,
      paidAt: inv.paid_at,
      pdfUrl: inv.pdf_url,
    }));
  },

  async downloadInvoice(invoiceId: string): Promise<Blob> {
    const api = await createServerApi('private');
    // Returns PDF blob
    const response = await api.authentication.DownloadInvoice(invoiceId);
    return response.pdf;
  },

  // ========== Payment Methods ==========

  async getPaymentMethods(): Promise<PaymentMethod[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetPaymentMethods();
    return response.payment_methods.map(pm => ({
      id: pm.id,
      type: pm.type as 'card' | 'bank_account',
      last4: pm.last4,
      brand: pm.brand,
      expMonth: pm.exp_month,
      expYear: pm.exp_year,
      isDefault: pm.is_default,
    }));
  },

  async addPaymentMethod(paymentMethodId: string): Promise<PaymentMethod> {
    const api = await createServerApi('private');
    const response = await api.authentication.AddPaymentMethod({ payment_method_id: paymentMethodId });
    return {
      id: response.payment_method.id,
      type: response.payment_method.type as 'card' | 'bank_account',
      last4: response.payment_method.last4,
      brand: response.payment_method.brand,
      expMonth: response.payment_method.exp_month,
      expYear: response.payment_method.exp_year,
      isDefault: response.payment_method.is_default,
    };
  },

  async setDefaultPaymentMethod(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.SetDefaultPaymentMethod({ payment_method_id: id });
  },

  async removePaymentMethod(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.RemovePaymentMethod({ payment_method_id: id });
  },

  // ========== Plans ==========

  async getAvailablePlans(): Promise<Plan[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetAvailablePlans();
    return response.plans.map(plan => ({
      id: plan.id,
      name: plan.name,
      price: plan.price,
      interval: plan.interval as 'month' | 'year',
      features: plan.features,
      trialDays: plan.trial_days,
    }));
  },

  // ========== Billing Portal ==========

  async getBillingPortalUrl(): Promise<{ url: string }> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetBillingPortalUrl();
    return { url: response.url };
  },
};

export default subscriptionsService;
