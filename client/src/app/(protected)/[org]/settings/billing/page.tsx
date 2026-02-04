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
            <CardTitle className="text-sm">Current Plan</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              $49 / month
            </CardDescription>
            <Badge
              variant="secondary"
              className="bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
            >
              <Target data-icon="inline-start" />
              Pro
            </Badge>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" className="w-full">
              Upgrade Plan
            </Button>
          </CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Payment Method</CardTitle>
            <CardDescription className="font-semibold">
              Credit Card
            </CardDescription>
            <Badge variant="secondary">
              <CreditCard data-icon="inline-start" />
              Visa Ending in 4242
            </Badge>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Stripe Connect</CardTitle>
            <CardDescription className="font-semibold">
              Accept payments directly from your customers
            </CardDescription>
            <Badge
              variant="secondary"
              className="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
            >
              <BadgeCheck data-icon="inline-start" />
              Connected
            </Badge>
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
