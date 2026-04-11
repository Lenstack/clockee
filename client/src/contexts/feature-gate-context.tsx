/**
 * Feature Gate Context
 *
 * Phase 8: Feature flag provider
 * Provides feature gate/flag functionality for conditional features
 *
 * TODO: Connect to real feature flag service
 * TODO: Add A/B testing support
 */

import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from "react";

export interface FeatureGate {
  /** Feature identifier */
  id: string;
  /** Whether feature is enabled */
  enabled: boolean;
  /** Feature metadata */
  metadata?: Record<string, unknown>;
}

export interface FeatureGateContextValue {
  /** All feature gates */
  features: Record<string, FeatureGate>;
  /** Loading state */
  isLoading: boolean;
  /** Check if feature is enabled */
  isEnabled: (featureId: string) => boolean;
  /** Get feature metadata */
  getFeature: (featureId: string) => FeatureGate | undefined;
  /** Refresh feature flags */
  refresh: () => Promise<void>;
}

const FeatureGateContext = createContext<FeatureGateContextValue | undefined>(
  undefined,
);

// Mock feature gates for UI testing
// TODO: Remove when implementing real feature flags
const MOCK_FEATURES: Record<string, FeatureGate> = {
  "ai-agents": { id: "ai-agents", enabled: true },
  "advanced-scheduling": { id: "advanced-scheduling", enabled: true },
  "team-collaboration": { id: "team-collaboration", enabled: true },
  "api-access": { id: "api-access", enabled: true },
  "custom-branding": { id: "custom-branding", enabled: false },
  "white-label": { id: "white-label", enabled: false },
  sso: { id: "sso", enabled: false },
  "audit-logs": { id: "audit-logs", enabled: false },
};

export interface FeatureGateProviderProps {
  children: ReactNode;
  organizationId?: string;
  userId?: string;
}

/**
 * Feature gate provider component
 *
 * @param props - Provider props
 * @returns Context provider
 */
export function FeatureGateProvider({
  children,
  organizationId,
  userId,
}: FeatureGateProviderProps) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [features] = useState<Record<string, FeatureGate>>(MOCK_FEATURES);
  const [isLoading, setIsLoading] = useState(false);

  // Load feature gates on mount
  // TODO: Replace with real feature flag service
  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      // TODO: Replace with real API call
      // const api = await createServerApi("private");
      // const gates = await api.features.GetFeatureGates({ organizationId, userId });
      // setFeatures(gates);

      // Mock delay
      await new Promise((resolve) => setTimeout(resolve, 100));

      console.log("[MOCK] Refreshing feature gates");
    } catch (error) {
      console.error("Failed to refresh feature gates:", error);
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, userId]);

  const isEnabled = useCallback(
    (featureId: string): boolean => {
      return features[featureId]?.enabled ?? false;
    },
    [features],
  );

  const getFeature = useCallback(
    (featureId: string): FeatureGate | undefined => {
      return features[featureId];
    },
    [features],
  );

  const value: FeatureGateContextValue = {
    features,
    isLoading,
    isEnabled,
    getFeature,
    refresh,
  };

  return (
    <FeatureGateContext.Provider value={value}>
      {children}
    </FeatureGateContext.Provider>
  );
}

/**
 * Use feature gate context hook
 *
 * @returns Feature gate context value
 */
export function useFeatureGate(): FeatureGateContextValue {
  const context = useContext(FeatureGateContext);
  if (!context) {
    throw new Error("useFeatureGate must be used within FeatureGateProvider");
  }
  return context;
}

/**
 * Feature gate component
 *
 * @param props - Gate props
 * @returns Children if feature enabled, null otherwise
 */
export interface FeatureGateProps {
  featureId: string;
  children: ReactNode;
  fallback?: ReactNode;
}

export function FeatureGate({
  featureId,
  children,
  fallback = null,
}: FeatureGateProps) {
  const { isEnabled, isLoading } = useFeatureGate();

  if (isLoading) {
    return fallback;
  }

  return isEnabled(featureId) ? <>{children}</> : <>{fallback}</>;
}
