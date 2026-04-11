/**
 * Billing Alert Component
 *
 * Displays alerts for billing issues:
 * - Past due payments
 * - Limits exceeded
 * - Subscription expiring soon
 * - Trial ending soon
 *
 * Usage:
 *   <BillingAlert
 *     status="past_due"
 *     creditsUsed={1200}
 *     creditsLimit={1000}
 *   />
 *
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/billing-alert.tsx
 * TODO: Connect to real subscription store
 */

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  CreditCard,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";

type SubscriptionStatus = "active" | "past_due" | "canceled" | "trialing";

interface BillingAlertProps {
  /** Subscription status */
  status?: SubscriptionStatus;
  /** Current credits used */
  creditsUsed?: number;
  /** Credits limit */
  creditsLimit?: number;
  /** Current users count */
  usersCount?: number;
  /** Users limit */
  usersLimit?: number;
  /** Days until trial ends (optional) */
  trialDaysLeft?: number;
  /** Days until subscription renews (optional) */
  renewalDaysLeft?: number;
  /** Custom className */
  className?: string;
  /** Action handler for "Pay Now" */
  onPayNow?: () => void;
  /** Action handler for "Upgrade Plan" */
  onUpgrade?: () => void;
}

export function BillingAlert({
  status,
  creditsUsed,
  creditsLimit,
  usersCount,
  usersLimit,
  trialDaysLeft,
  renewalDaysLeft,
  className = "",
  onPayNow,
  onUpgrade,
}: BillingAlertProps) {
  const alerts = [];

  // Past due payment alert
  if (status === "past_due") {
    alerts.push({
      variant: "destructive" as const,
      icon: CreditCard,
      title: "Payment Past Due",
      description:
        "Your subscription payment is overdue. Please update your payment method to avoid service interruption.",
      action: (
        <Button variant="outline" size="sm" onClick={onPayNow}>
          Pay Now
        </Button>
      ),
    });
  }

  // Credits exceeded alert
  if (creditsLimit && creditsUsed && creditsUsed > creditsLimit) {
    alerts.push({
      variant: "destructive" as const,
      icon: TrendingUp,
      title: "Credits Limit Exceeded",
      description: `You've used ${creditsUsed} out of ${creditsLimit} credits. Upgrade your plan to continue using credits.`,
      action: (
        <Button variant="outline" size="sm" onClick={onUpgrade}>
          Upgrade Plan
        </Button>
      ),
    });
  }

  // Users limit exceeded alert
  if (usersLimit && usersCount && usersCount > usersLimit) {
    alerts.push({
      variant: "destructive" as const,
      icon: AlertTriangle,
      title: "User Limit Exceeded",
      description: `You have ${usersCount} users but your plan allows only ${usersLimit}. Upgrade to add more team members.`,
      action: (
        <Button variant="outline" size="sm" onClick={onUpgrade}>
          Upgrade Plan
        </Button>
      ),
    });
  }

  // Trial ending soon alert
  if (trialDaysLeft !== undefined && trialDaysLeft > 0 && trialDaysLeft <= 7) {
    alerts.push({
      variant: "default" as const,
      icon: AlertCircle,
      title: `Trial Ending ${trialDaysLeft === 1 ? "Tomorrow" : `in ${trialDaysLeft} Days`}`,
      description:
        "Your free trial is ending soon. Subscribe to continue enjoying all features.",
      action: (
        <Button variant="outline" size="sm" onClick={onUpgrade}>
          Subscribe Now
        </Button>
      ),
    });
  }

  // Subscription renewing soon (informational)
  if (
    renewalDaysLeft !== undefined &&
    renewalDaysLeft > 0 &&
    renewalDaysLeft <= 3
  ) {
    alerts.push({
      variant: "default" as const,
      icon: AlertCircle,
      title: `Subscription Renews ${renewalDaysLeft === 1 ? "Tomorrow" : `in ${renewalDaysLeft} Days`}`,
      description: `Your subscription will renew automatically. Make sure your payment method is up to date.`,
      action: null,
    });
  }

  // No alerts to show
  if (alerts.length === 0) {
    return null;
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {alerts.map((alert, index) => (
        <Alert key={index} variant={alert.variant}>
          <alert.icon className="h-5 w-5" />
          <AlertTitle>{alert.title}</AlertTitle>
          <AlertDescription className="mt-2 flex items-center justify-between">
            <span>{alert.description}</span>
            {alert.action && <div className="ml-4">{alert.action}</div>}
          </AlertDescription>
        </Alert>
      ))}
    </div>
  );
}
