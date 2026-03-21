import { Badge } from "@/components/ui/badge";
import { Coins } from "lucide-react";

export const AppCredits = () => {
  return (
    <Badge variant="secondary">
      <Coins data-icon="inline-start" />
      50 Credits
    </Badge>
  );
};
