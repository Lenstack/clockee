import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { BadgeCheck, CreditCard, Plus, Target } from "lucide-react";

export default function BillingPage() {
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-end items-center gap-4">
        <Button variant="outline" className="pl-2">
          <Plus className="w-4 h-4" />
          Manage Billing
        </Button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm"></CardTitle>
            <CardDescription className="text-2xl font-semibold"></CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm"></CardTitle>
            <CardDescription className="font-semibold"></CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm"></CardTitle>
            <CardDescription className="font-semibold"></CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Billing History</CardTitle>
            <CardDescription className="font-semibold">
              No billing history available
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
