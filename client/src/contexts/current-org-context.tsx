/**
 * Current Organization Context
 *
 * React context for managing current organization state.
 * Phase 1: Placeholder implementation - provides mock org data
 *
 * TODO: Connect to organization store in Phase 6
 * TODO: Implement real org switching logic
 */

import { createContext, useContext, useState, type ReactNode } from "react";

interface Organization {
  id: string;
  name: string;
  image?: string;
}

interface CurrentOrgContextValue {
  /** Current organization */
  org: Organization | null;
  /** Loading state */
  isLoading: boolean;
  /** List of available organizations */
  organizations: Organization[];
  /** Switch to a different organization */
  switchOrg: (orgId: string) => void;
}

const CurrentOrgContext = createContext<CurrentOrgContextValue | undefined>(
  undefined,
);

// TODO: Replace with mock data from constants
const MOCK_ORGANIZATIONS: Organization[] = [
  { id: "org-1", name: "Acme Corp", image: "" },
  { id: "org-2", name: "Stark Industries", image: "" },
  { id: "org-3", name: "Wayne Enterprises", image: "" },
];

interface CurrentOrgProviderProps {
  children: ReactNode;
  /** Default organization ID */
  defaultOrgId?: string;
}

export const CurrentOrgProvider = ({
  children,
  defaultOrgId,
}: CurrentOrgProviderProps) => {
  // TODO: Replace with useOrganization() hook from Phase 6
  const [currentOrgId, setCurrentOrgId] = useState<string>(
    defaultOrgId || MOCK_ORGANIZATIONS[0].id,
  );
  const [isLoading, setIsLoading] = useState(false);

  const currentOrg =
    MOCK_ORGANIZATIONS.find((org) => org.id === currentOrgId) || null;

  const switchOrg = (orgId: string) => {
    // TODO: Implement real org switching in Phase 6
    setIsLoading(true);
    setCurrentOrgId(orgId);
    // TODO: Call API to switch org
    // TODO: Update organization store
    setTimeout(() => setIsLoading(false), 100); // Mock loading
  };

  const value: CurrentOrgContextValue = {
    org: currentOrg,
    isLoading,
    organizations: MOCK_ORGANIZATIONS,
    switchOrg,
  };

  return (
    <CurrentOrgContext.Provider value={value}>
      {children}
    </CurrentOrgContext.Provider>
  );
};

export const useCurrentOrg = () => {
  const context = useContext(CurrentOrgContext);
  if (context === undefined) {
    throw new Error("useCurrentOrg must be used within a CurrentOrgProvider");
  }
  return context;
};

/**
 * Hook to get current organization ID only
 * Useful for layouts that don't need full org data
 */
export const useCurrentOrgId = () => {
  const context = useContext(CurrentOrgContext);
  return context?.org?.id;
};
