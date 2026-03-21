import { Badge } from "@/components/ui/badge";
import { useSession } from "@/contexts/session-context";
import { Coins } from "lucide-react";

export const AppCredits = () => {
  const { session } = useSession();

  return (
    <Badge variant="secondary">
      <Coins data-icon="inline-start" />
      {
        session?.organizations.find((org) => org.is_current)?.subscription
          .plan_name
      }
    </Badge>
  );
};
