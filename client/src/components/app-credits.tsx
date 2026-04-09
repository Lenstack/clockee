import { Badge } from "@/components/ui/badge";
import { useSession } from "@/hooks/use-session";
import { Coins } from "lucide-react";

export const AppCredits = () => {
  const { subscription } = useSession();

  return (
    <Badge variant="secondary">
      <Coins data-icon="inline-start" />
      {subscription?.plan_name}
    </Badge>
  );
};
