/**
 * Billing Page
 *
 * Phase 4 Task P4-T01: Migrate settings pages
 * Migrated from: /old/src/pages/(protected)/(settings)/billing.tsx
 *
 * Displays subscription details, usage metrics, and billing history.
 * Uses new SaaS components for polished UX.
 */

import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Badge } from "@/components/ui/badge";
// TODO: Implement SaaS components
// import { MultiUsageMeter, BillingAlert, PlanBadge } from '@/components/business';
// TODO: Implement subscription context
// import { useSubscription } from '@/contexts/subscription-context';
// import { useCurrentOrgId } from '@/contexts/current-org-context';
// import { PLANS } from '@/constants/plans';
// import type { entities } from '@/generated/client';
// import { createServerApi } from '@/lib/api-client';
import { ArrowUpRight, BadgeCheck, Plus, Scroll } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/business/copy-button";

// TODO: Replace with real contexts when available
const useMockSubscription = () => ({
  subscription: {
    status: "active",
    usage: {
      credits: 500,
      users: 3,
    },
    plan: {
      name: "Pro",
      limits: {
        credits: 1000,
        users: 10,
      },
    },
  },
  isLoading: false,
  isUsageExceeded: false,
});

const useMockCurrentOrgId = () => "org-123";

// TODO: Define proper types
interface Invoice {
  Id: string;
  Status: string;
  AmountDue: number;
  CreatedAt: string;
}

// Placeholder for SaaS components
const BillingAlert = () => (
  <div className="p-4 bg-yellow-50 text-yellow-800 rounded-lg">
    TODO: Implement BillingAlert
  </div>
);
const MultiUsageMeter = () => (
  <div className="p-4 bg-blue-50 text-blue-800 rounded-lg">
    TODO: Implement MultiUsageMeter
  </div>
);
const PLANS = [
  { name: "Free", price: 0, limits: { credits: 100, users: 1 } },
  { name: "Pro", price: 29, limits: { credits: 1000, users: 10 } },
  { name: "Business", price: 99, limits: { credits: 10000, users: 50 } },
  { name: "Enterprise", price: 299, limits: { credits: 100000, users: 100 } },
];

export const BillingPage = () => {
  // TODO: Replace with real contexts
  const orgId = useMockCurrentOrgId();
  const { subscription, isLoading, isUsageExceeded } = useMockSubscription();
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  // TODO: Implement real API call
  const getInvoices = async () => {
    console.log("TODO: Fetch invoices for", orgId);
    // Mock invoices
    setInvoices([
      {
        Id: "inv-1234567890abcdef",
        Status: "paid",
        AmountDue: 2900,
        CreatedAt: "2024-01-01",
      },
      {
        Id: "inv-0987654321fedcba",
        Status: "pending",
        AmountDue: 2900,
        CreatedAt: "2024-02-01",
      },
    ]);
  };

  // Simulate fetching invoices
  useState(() => {
    getInvoices();
  });

  if (isLoading || !subscription) {
    return (
      <div className="p-4 space-y-4">
        <div className="text-center text-muted-foreground">
          Loading subscription details...
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {/* Billing Alerts */}
      <BillingAlert />

      {/* Usage Overview */}
      <MultiUsageMeter />

      {/* Current Plan */}
      <div className="flex justify-end items-center gap-4">
        <Button variant="outline" className="pl-2">
          <Plus className="w-4 h-4" />
          Manage Billing
        </Button>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PLANS.map((plan, key) => (
          <Card key={key} className="shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                {plan.name}
                {subscription.plan.name === plan.name && (
                  <Badge
                    variant="secondary"
                    className="ml-2 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                  >
                    <BadgeCheck className="w-4 h-4 inline" />
                    Active
                  </Badge>
                )}
              </CardTitle>
              <CardDescription className="font-semibold">
                Billed monthly
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-3xl font-semibold">
                ${plan.price} <span className="text-sm">/ month</span>
              </CardDescription>
            </CardContent>
            <CardFooter>
              <Button
                variant={
                  subscription.plan.name === plan.name ? "default" : "outline"
                }
                className="w-full"
                disabled={subscription.plan.name === plan.name}
              >
                {subscription.plan.name === plan.name
                  ? "Current Plan"
                  : "Upgrade"}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* Billing History */}
      <div>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">
              Billing History
              <Badge
                variant="secondary"
                className="ml-2 bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300"
              >
                <BadgeCheck className="w-4 h-4 inline" />
                {invoices && invoices.length > 0
                  ? "Available"
                  : "No billing history available"}
              </Badge>
            </CardTitle>
            <CardDescription className="font-semibold">
              This is the billing history of your organization.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      {/* Invoice List */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {invoices.map((invoice, key) => (
          <Item variant="outline" key={key} className="bg-card">
            <ItemMedia variant="icon">
              <Scroll className="w-4 h-4" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>
                {invoice.Id.slice(0, 16)}... <CopyButton value={invoice.Id} />
              </ItemTitle>
              <ItemDescription>{invoice.Status}</ItemDescription>
              <ItemDescription>${invoice.AmountDue}</ItemDescription>
              <ItemDescription>{invoice.CreatedAt}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button variant="outline" size="icon-sm">
                <ArrowUpRight className="w-4 h-4" />
              </Button>
            </ItemActions>
          </Item>
        ))}
      </div>
    </div>
  );
};
