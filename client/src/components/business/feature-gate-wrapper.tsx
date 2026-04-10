/**
 * Feature Gate Wrapper Component
 * 
 * Hides or disables content based on plan requirements.
 * Used to gate features by subscription tier.
 */

import type { ReactNode } from 'react';
import { PlanBadge, type PlanName } from './plan-badge';
import { Button } from '@/components/ui/button';
import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

export type FeatureGateVariant = 'hide' | 'disable' | 'show-locked';

export interface FeatureGateProps {
  /** Required plan to access feature */
  requiredPlan: PlanName | string;
  /** Current user's plan */
  currentPlan?: PlanName | string;
  /** Feature name for messaging */
  featureName?: string;
  /** Content to gate */
  children: ReactNode;
  /** Gating strategy */
  variant?: FeatureGateVariant;
  /** Custom className for locked state */
  className?: string;
  /** Custom upgrade message */
  upgradeMessage?: string;
  /** Upgrade CTA button */
  upgradeCta?: ReactNode;
  /** Callback when locked content is clicked */
  onLockedClick?: () => void;
}

const planHierarchy: Record<PlanName | string, number> = {
  free: 0,
  basic: 1,
  pro: 2,
  enterprise: 3,
};

function canAccessFeature(currentPlan: string, requiredPlan: string): boolean {
  const currentLevel = planHierarchy[currentPlan.toLowerCase()] ?? 0;
  const requiredLevel = planHierarchy[requiredPlan.toLowerCase()] ?? 0;
  return currentLevel >= requiredLevel;
}

export function FeatureGateWrapper({
  requiredPlan,
  currentPlan = 'free',
  featureName,
  children,
  variant = 'hide',
  className = '',
  upgradeMessage,
  upgradeCta,
  onLockedClick,
}: FeatureGateProps) {
  const hasAccess = canAccessFeature(currentPlan, requiredPlan);

  if (hasAccess) {
    return <>{children}</>;
  }

  if (variant === 'hide') {
    return null;
  }

  if (variant === 'disable') {
    return (
      <div className={cn("relative", className)}>
        {children}
        <div 
          className="absolute inset-0 bg-background/50 backdrop-blur-[1px] flex items-center justify-center cursor-not-allowed"
          onClick={onLockedClick}
        >
          <div className="bg-popover text-popover-foreground px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
            <Lock className="w-4 h-4" />
            <span className="text-sm font-medium">
              {featureName || 'This feature'} requires {requiredPlan} plan
            </span>
          </div>
        </div>
      </div>
    );
  }

  // variant === 'show-locked'
  return (
    <div 
      className={cn(
        "p-6 border rounded-lg bg-muted/30 relative overflow-hidden",
        className
      )}
    >
      {/* Blur overlay */}
      <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-0" />
      
      {/* Lock icon centered */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center py-8">
        <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <Lock className="h-8 w-8 text-muted-foreground" />
        </div>
        
        <h3 className="text-lg font-semibold mb-2">
          {featureName || 'This feature'} is not available
        </h3>
        
        <p className="text-sm text-muted-foreground mb-4 max-w-md">
          {upgradeMessage || `Upgrade to ${requiredPlan} plan to unlock this feature.`}
        </p>
        
        <div className="flex items-center gap-4 mb-4">
          <span className="text-sm text-muted-foreground">Current plan:</span>
          <PlanBadge plan={currentPlan} iconSize="sm" />
        </div>
        
        <div className="flex items-center gap-2">
          {upgradeCta || (
            <Button size="sm">
              Upgrade to {requiredPlan}
            </Button>
          )}
        </div>
      </div>
      
      {/* Blurred content in background */}
      <div className="relative z-0 opacity-20 blur-sm select-none pointer-events-none">
        {children}
      </div>
    </div>
  );
}

/**
 * Simple feature gate HOC
 */
export function withFeatureGate<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  requiredPlan: PlanName | string,
  featureName?: string
) {
  return function WithFeatureGate(props: P & Omit<FeatureGateProps, 'children' | 'requiredPlan'>) {
    const { currentPlan, variant, onLockedClick } = props;
    
    return (
      <FeatureGateWrapper
        requiredPlan={requiredPlan}
        currentPlan={currentPlan}
        featureName={featureName}
        variant={variant}
        onLockedClick={onLockedClick}
      >
        <WrappedComponent {...props} />
      </FeatureGateWrapper>
    );
  };
}

export default FeatureGateWrapper;
