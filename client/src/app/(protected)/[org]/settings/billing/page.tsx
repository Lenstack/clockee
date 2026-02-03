import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Plus } from "lucide-react";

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
            <CardTitle className="text-sm">Current Plan</CardTitle>
            <CardDescription className="font-semibold">Free</CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Payment Methods</CardTitle>
            <CardDescription className="font-semibold">Card</CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Stripe Status</CardTitle>
            <CardDescription className="font-semibold">
              Connected
            </CardDescription>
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
