import { Button } from "@/components/ui/button";
import { Shield } from "lucide-react";

export const AgentDetailsPage = () => {
  return (
    <div className="space-y-4">
      <div className="border-b p-4">
        <div className="flex justify-end items-center gap-4">
          <Button variant="outline">
            <Shield className="w-4 h-4" />
            Save Changes
          </Button>
        </div>
      </div>
      <div className="p-4"></div>
    </div>
  );
};
