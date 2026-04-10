/**
 * Feature Gate Wrapper
 * 
 * Wraps premium features with automatic gating and upgrade CTA.
 * Shows feature if enabled, otherwise shows upgrade prompt.
 * 
 * Usage:
 *   <FeatureGateWrapper
 *     feature="ai_agents"
 *     requiredPlan="pro"
 *   >
 *     <AIAgentsPanel />
 *   </FeatureGateWrapper>
 * 
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/feature-gate-wrapper.tsx
 * TODO: Connect to real feature flag and subscription services
 */

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Lock, Crown } from 'lucide-react';

type FeatureFlag = string;
type PlanName = 'free' | 'basic' | 'pro' | 'enterprise';

interface FeatureGateWrapperProps {
  /** Feature flag to check */
  feature: FeatureFlag;
  /** Minimum plan required */
  requiredPlan: PlanName;
  /** Content to render if feature enabled */
  children: React.ReactNode;
  /** Upgrade URL (optional) */
  upgradeUrl?: string;
  /** Custom message when feature locked */
  lockedMessage?: string;
  /** Show locked overlay instead of replacement */
  overlay?: boolean;
}

/**
 * FeatureGateWrapper - Placeholder implementation
 * TODO: Implement real feature gate logic with:
 * - useFeatureGate hook for feature flags
 * - useSubscription hook for plan checking
 * - Real plan requirement validation
 */
export function FeatureGateWrapper({
  feature,
  requiredPlan,
  children,
  upgradeUrl,
  lockedMessage,
  overlay = false,
}: FeatureGateWrapperProps) {
  // TODO: Implement real feature gate logic
  // const { isEnabled } = useFeatureGate();
  // const { checkPlan } = useSubscription();
  // const featureEnabled = isEnabled(feature);
  // const planRequirementMet = checkPlan(requiredPlan);
  // const isLocked = !(featureEnabled && planRequirementMet);

  // For now, always show children (unlocked)
  // Remove this default and implement real logic when hooks are available
  return <>{children}</>;

  // TODO: Implement locked state rendering
  /*
  if (!isLocked) {
    return <>{children}</>;
  }

  // Show overlay on top of content
  if (overlay) {
    return (
      <div className="relative">
        {children}
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader className="text-center">
              <Lock className="w-12 h-12 mx-auto mb-2 text-muted-foreground" />
              <CardTitle>Feature Locked</CardTitle>
              <CardDescription>
                {lockedMessage || `Upgrade to ${requiredPlan} plan to unlock this feature`}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              {upgradeUrl ? (
                <Button onClick={() => (window.location.href = upgradeUrl)}>
                  <Crown className="w-4 h-4 mr-2" />
                  Upgrade to {requiredPlan.charAt(0).toUpperCase() + requiredPlan.slice(1)}
                </Button>
              ) : (
                <Button variant="secondary" disabled>
                  Feature Requires Upgrade
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Show replacement locked state
  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader className="text-center">
        <Lock className="w-12 h-12 mx-auto mb-2 text-muted-foreground" />
        <CardTitle>Upgrade to Unlock</CardTitle>
        <CardDescription>
          {lockedMessage || `This feature is available on the ${requiredPlan} plan and above`}
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center">
        <div className="text-sm text-muted-foreground mb-4">
          Get access to this feature and more by upgrading your plan.
        </div>
        {upgradeUrl ? (
          <Button size="lg" onClick={() => (window.location.href = upgradeUrl)}>
            <Crown className="w-4 h-4 mr-2" />
            Upgrade to {requiredPlan.charAt(0).toUpperCase() + requiredPlan.slice(1)}
          </Button>
        ) : (
          <Button size="lg" variant="secondary" disabled>
            Feature Requires Upgrade
          </Button>
        )}
      </CardContent>
    </Card>
  );
  */
}

/**
 * Simple Feature Badge
 * Shows "Upgrade Required" badge for locked features
 */
export function FeatureLockedBadge({ feature }: { feature: string }) {
  return (
    <Badge variant="secondary" className="gap-1">
      <Lock className="w-3 h-3" />
      Upgrade Required
    </Badge>
  );
}
