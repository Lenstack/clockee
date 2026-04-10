/**
 * Billing Page
 * 
 * Displays subscription details, usage metrics, and billing history.
 * Uses new SaaS components for polished UX.
 */

import { CopyButton } from '@/components/copy-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item';
import { MultiUsageMeter, BillingAlert, PlanBadge } from '@/components/saas';
import { useSubscription } from '@/contexts/subscription-context';
import { useCurrentOrgId } from '@/contexts/current-org-context';
import { PLANS } from '@/constants/plans';
import type { entities } from '@/generated/client';
import { createServerApi } from '@/lib/api-client';
import { ArrowUpRight, BadgeCheck, Plus, Scroll } from 'lucide-react';
import { useEffect, useState } from 'react';

export const BillingPage = () => {
  const orgId = useCurrentOrgId();
  const { subscription, isLoading, isUsageExceeded } = useSubscription();
  const [invoices, setInvoices] = useState<entities.Invoice[]>([]);

  const getInvoices = async () => {
    try {
      const api = await createServerApi('private');
      const { invoices } = await api.subscriptions.GetInvoices(orgId);
      setInvoices(invoices);
    } catch (error) {
      console.error('Failed to fetch invoices:', error);
    }
  };

  useEffect(() => {
    if (orgId) {
      getInvoices();
    }
  }, [orgId]);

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
      <BillingAlert
        status={subscription.status}
        creditsUsed={subscription.usage.credits}
        creditsLimit={subscription.plan.limits.credits}
        usersCount={subscription.usage.users}
        usersLimit={subscription.plan.limits.users}
      />

      {/* Usage Overview */}
      <MultiUsageMeter
        usage={subscription.usage}
        limits={subscription.plan.limits}
        planName={subscription.plan.name}
        showUpgradeCta={isUsageExceeded}
        upgradeUrl={`/${orgId}/settings/billing/upgrade`}
      />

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
                    <BadgeCheck data-icon="inline-start" />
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
                variant={subscription.plan.name === plan.name ? 'default' : 'outline'}
                className="w-full"
                disabled={subscription.plan.name === plan.name}
              >
                {subscription.plan.name === plan.name ? 'Current Plan' : 'Upgrade'}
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
                <BadgeCheck data-icon="inline-start" />
                {invoices && invoices.length > 0
                  ? 'Available'
                  : 'No billing history available'}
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
