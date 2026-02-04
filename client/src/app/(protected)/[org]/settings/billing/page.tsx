import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { BadgeCheck, Plus } from "lucide-react";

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
            <CardTitle className="text-sm">Plan Limits</CardTitle>
            <CardDescription className="text-xl font-semibold">
              1000
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Credit Limits</CardTitle>
            <CardDescription className="text-xl font-semibold">
              $1000
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Stripe Status</CardTitle>
            <div className="pt-1">
              <Badge
                variant="secondary"
                className="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
              >
                <BadgeCheck data-icon="inline-start" />
                Connected
              </Badge>
            </div>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-2">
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
