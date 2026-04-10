/**
 * App Credits Component
 * 
 * Displays the current subscription plan/credits badge.
 * 
 * Phase 7 Task P7-T11 - Migrated from /old/src/components/app-credits.tsx
 * TODO: Connect to real subscription store and fix type
 */

import { Badge } from "@/components/ui/badge";
import { Coins } from "lucide-react";

export function AppCredits() {
  // TODO: Replace with real subscription hook
  // const { subscription } = useSubscription();
  
  // Mock data for UI testing
  const mockPlan = 'Free';
  
  return (
    <Badge variant="secondary">
      <Coins className="w-3 h-3 mr-1" />
      {mockPlan}
    </Badge>
  );
}
