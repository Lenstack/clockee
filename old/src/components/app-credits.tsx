import { Badge } from "@/components/ui/badge";
import { useSession } from "@/hooks/use-session";
import { Coins } from "lucide-react";

export const AppCredits = () => {
  const { subscription } = useSession();

  return (
    <Badge variant="secondary">
      <Coins data-icon="inline-start" />
      {/* TODO: Fix subscription type - plan_name property doesn't exist */}
      {(subscription as any)?.plan_name || 'Free'}
    </Badge>
  );
};
