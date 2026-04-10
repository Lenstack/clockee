/**
 * Feature Gate Context
 * 
 * Provides feature flag evaluation to all components.
 * Features can be gated by plan, role, or percentage rollout.
 * 
 * Usage:
 *   <FeatureGateProvider>
 *     <YourApp />
 *   </FeatureGateProvider>
 * 
 *   const { isEnabled } = useFeatureGate();
 *   if (isEnabled('ai_agents')) {
 *     return <AIFeatures />;
 *   }
 */

import { createContext, useContext, useMemo } from 'react';
import { useSubscription } from './subscription-context';
import { useCurrentOrg } from './current-org-context';

/**
 * Available feature flags
 */
export type FeatureFlag =
  | 'ai_agents'
  | 'advanced_calendar'
  | 'team_views'
  | 'custom_branding'
  | 'api_access'
  | 'webhooks'
  | 'analytics'
  | 'integrations'
  | 'priority_support';

/**
 * Feature configuration
 */
interface FeatureConfig {
  /** Minimum plan required */
  minPlan?: 'free' | 'basic' | 'pro' | 'enterprise';
  /** Required role (optional) */
  minRole?: 'viewer' | 'member' | 'admin' | 'owner';
  /** Percentage rollout (0-100, optional) */
  rolloutPercentage?: number;
  /** Explicit org IDs to enable (optional) */
  enabledOrgs?: string[];
  /** Explicit org IDs to disable (optional) */
  disabledOrgs?: string[];
}

/**
 * Feature flag configuration
 * Update this when adding new features
 */
const FEATURE_CONFIG: Record<FeatureFlag, FeatureConfig> = {
  ai_agents: {
    minPlan: 'pro',
  },
  advanced_calendar: {
    minPlan: 'pro',
  },
  team_views: {
    minPlan: 'enterprise',
  },
  custom_branding: {
    minPlan: 'enterprise',
  },
  api_access: {
    minPlan: 'pro',
  },
  webhooks: {
    minPlan: 'pro',
  },
  analytics: {
    minPlan: 'basic',
  },
  integrations: {
    minPlan: 'basic',
  },
  priority_support: {
    minPlan: 'enterprise',
  },
};

/**
 * Context value shape
 */
interface FeatureGateContextValue {
  /** Check if a feature is enabled */
  isEnabled: (feature: FeatureFlag) => boolean;
  /** Check if plan meets minimum requirement */
  checkPlan: (requiredPlan: string) => boolean;
  /** Check if user has required role */
  hasRole: (requiredRole: string) => boolean;
}

const FeatureGateContext = createContext<FeatureGateContextValue | null>(null);

/**
 * Feature Gate Provider
 * 
 * Evaluates feature flags based on subscription plan, role, and rollout configuration.
 */
export const FeatureGateProvider = ({ children }: { children: React.ReactNode }) => {
  const { subscription } = useSubscription();
  const { org, hasRole: hasOrgRole } = useCurrentOrg();

  const value = useMemo<FeatureGateContextValue>(() => {
    const planName = subscription?.plan.name ?? 'free';
    const currentOrg = org;

    // Plan hierarchy
    const planOrder = { free: 0, basic: 1, pro: 2, enterprise: 3 };
    const currentPlanLevel = planOrder[planName as keyof typeof planOrder] ?? 0;

    return {
      /**
       * Check if a feature is enabled
       */
      isEnabled: (feature: FeatureFlag): boolean => {
        const config = FEATURE_CONFIG[feature];
        if (!config) {
          // Unknown feature - default to disabled
          console.warn(`Unknown feature flag: ${feature}`);
          return false;
        }

        // Check if org is explicitly disabled
        if (config.disabledOrgs?.includes(currentOrg?.id ?? '')) {
          return false;
        }

        // Check if org is explicitly enabled
        if (config.enabledOrgs?.length && !config.enabledOrgs.includes(currentOrg?.id ?? '')) {
          return false;
        }

        // Check minimum plan requirement
        if (config.minPlan) {
          const requiredPlanLevel = planOrder[config.minPlan] ?? 0;
          if (currentPlanLevel < requiredPlanLevel) {
            return false;
          }
        }

        // Check minimum role requirement
        if (config.minRole && currentOrg) {
          if (!hasOrgRole(config.minRole)) {
            return false;
          }
        }

        // Check rollout percentage (deterministic by org ID)
        if (config.rolloutPercentage !== undefined && config.rolloutPercentage < 100) {
          if (!currentOrg?.id) return false;

          // Hash org ID to get deterministic percentage
          const hash = currentOrg.id.split('').reduce((acc, char) => {
            return ((acc << 5) - acc + char.charCodeAt(0)) | 0;
          }, 0);

          const orgPercentage = Math.abs(hash % 100);
          if (orgPercentage >= config.rolloutPercentage) {
            return false;
          }
        }

        return true;
      },

      /**
       * Check if current plan meets minimum requirement
       */
      checkPlan: (requiredPlan: string): boolean => {
        const requiredPlanLevel = planOrder[requiredPlan as keyof typeof planOrder] ?? 0;
        return currentPlanLevel >= requiredPlanLevel;
      },

      /**
       * Check if user has required role
       */
      hasRole: (requiredRole: string): boolean => {
        if (!currentOrg) return false;

        const roleOrder = { viewer: 0, member: 1, admin: 2, owner: 3 };
        const currentRoleLevel = roleOrder[currentOrg.role as keyof typeof roleOrder] ?? 0;
        const requiredRoleLevel = roleOrder[requiredRole as keyof typeof roleOrder] ?? 0;

        return currentRoleLevel >= requiredRoleLevel;
      },
    };
  }, [subscription, org, hasOrgRole]);

  return (
    <FeatureGateContext.Provider value={value}>
      {children}
    </FeatureGateContext.Provider>
  );
};

/**
 * Use Feature Gate Context
 * 
 * @returns Feature gate context value
 * 
 * @example
 * const { isEnabled } = useFeatureGate();
 * if (isEnabled('ai_agents')) {
 *   return <AIFeatures />;
 * }
 */
export const useFeatureGate = () => {
  const context = useContext(FeatureGateContext);
  if (!context) {
    throw new Error('useFeatureGate must be used within a FeatureGateProvider');
  }
  return context;
};

/**
 * Convenience hook to check if a feature is enabled
 */
export const useIsFeatureEnabled = (feature: FeatureFlag) => {
  const { isEnabled } = useFeatureGate();
  return isEnabled(feature);
};

/**
 * HOC for wrapping components with feature gate
 * 
 * @param feature - Feature flag to check
 * @param Fallback - Component to render if feature is disabled (optional)
 */
export function withFeatureGate<P extends object>(
  feature: FeatureFlag,
  Fallback?: React.ComponentType<P>
) {
  return function WithFeatureGateComponent(props: P) {
    const { isEnabled } = useFeatureGate();

    if (!isEnabled(feature)) {
      return Fallback ? <Fallback {...props} /> : null;
    }

    const WrappedComponent = (feature as unknown) as React.ComponentType<P>;
    return <WrappedComponent {...props} />;
  };
}
