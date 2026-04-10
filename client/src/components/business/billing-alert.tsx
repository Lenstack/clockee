/**
 * Billing Alert Component
 * 
 * Displays billing-related alerts and notifications.
 * Used on billing page and dashboard.
 */

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Info, CheckCircle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export type AlertType = 'info' | 'warning' | 'error' | 'success';

export interface BillingAlertProps {
  /** Alert type */
  type?: AlertType;
  /** Alert title */
  title: string;
  /** Alert description */
  description?: string;
  /** Custom icon */
  icon?: ReactNode;
  /** Custom className */
  className?: string;
  /** Action button */
  action?: ReactNode;
  /** Dismissible */
  dismissible?: boolean;
  /** On dismiss handler */
  onDismiss?: () => void;
}

const alertConfig = {
  info: {
    icon: <Info className="h-5 w-5" />,
    className: 'bg-blue-50 text-blue-900 dark:bg-blue-900/20 dark:text-blue-300 border-blue-200',
  },
  warning: {
    icon: <AlertTriangle className="h-5 w-5" />,
    className: 'bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-300 border-amber-200',
  },
  error: {
    icon: <XCircle className="h-5 w-5" />,
    className: 'bg-red-50 text-red-900 dark:bg-red-900/20 dark:text-red-300 border-red-200',
  },
  success: {
    icon: <CheckCircle className="h-5 w-5" />,
    className: 'bg-green-50 text-green-900 dark:bg-green-900/20 dark:text-green-300 border-green-200',
  },
};

export function BillingAlert({
  type = 'info',
  title,
  description,
  icon,
  className = '',
  action,
  dismissible,
  onDismiss,
}: BillingAlertProps) {
  const config = alertConfig[type];

  return (
    <Alert
      className={cn(
        'relative',
        config.className,
        className
      )}
    >
      {icon || config.icon}
      <AlertTitle className="font-semibold">{title}</AlertTitle>
      {description && (
        <AlertDescription className="mt-1 text-sm">
          {description}
        </AlertDescription>
      )}
      {action && (
        <div className="mt-3">{action}</div>
      )}
      {dismissible && onDismiss && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-2 right-2"
          onClick={onDismiss}
        >
          <XCircle className="h-4 w-4" />
        </Button>
      )}
    </Alert>
  );
}

/**
 * Pre-built billing alert variants
 */

export function PaymentFailedAlert({ onRetry }: { onRetry?: () => void }) {
  return (
    <BillingAlert
      type="error"
      title="Payment Failed"
      description="Your latest payment could not be processed. Please update your payment method."
      action={
        onRetry && (
          <Button size="sm" onClick={onRetry}>
            Retry Payment
          </Button>
        )
      }
    />
  );
}

export function UsageLimitAlert({ onUpgrade }: { onUpgrade?: () => void }) {
  return (
    <BillingAlert
      type="warning"
      title="Usage Limit Reached"
      description="You've reached 90% of your plan's usage limit. Upgrade to avoid service interruptions."
      action={
        onUpgrade && (
          <Button size="sm" variant="outline" onClick={onUpgrade}>
            Upgrade Plan
          </Button>
        )
      }
    />
  );
}

export function SubscriptionRenewalAlert({ date }: { date: string }) {
  return (
    <BillingAlert
      type="info"
      title="Subscription Renewal"
      description={`Your subscription will renew on ${date}.`}
    />
  );
}

export function PaymentSuccessAlert() {
  return (
    <BillingAlert
      type="success"
      title="Payment Successful"
      description="Your payment has been processed successfully. Thank you!"
    />
  );
}

export default BillingAlert;
