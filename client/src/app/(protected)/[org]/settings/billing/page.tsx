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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PLANS } from "@/constants/plans";
import { createServerApi } from "@/lib/wrapper";
import { BadgeCheck, Plus } from "lucide-react";

export default async function BillingPage() {
  const api = await createServerApi("private");

  const invoices = [
    {
      id: "1",
      status: "Paid",
      amount: 100,
      date: "2023-01-01",
      pdfUrl: "/path/to/pdf",
    },
    {
      id: "2",
      status: "Pending",
      amount: 200,
      date: "2023-02-01",
      pdfUrl: "/path/to/pdf",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-end items-center gap-4">
        <Button variant="outline" className="pl-2">
          <Plus className="w-4 h-4" />
          Manage Billing
        </Button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PLANS.map((plan, key) => (
          <Card key={key} className="shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                {plan.name}
                <Badge variant="secondary" className="ml-2">
                  <BadgeCheck data-icon="inline-start" />
                  Active
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Billed monthly
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-3xl font-semibold">
                ${plan.price} <span className="text-sm">/ month</span>
              </CardDescription>
            </CardContent>
            <CardFooter>
              <Button variant="outline" className="w-full">
                Upgrade Plan
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
      <div>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Billing History</CardTitle>
            <CardDescription className="font-semibold">
              {invoices && invoices.length > 0
                ? "Available"
                : "No billing history available"}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="space-y-4">
        {invoices.map((invoice, index) => (
          <Card key={index} className="shadow-none">
            <CardHeader className="flex">
              <CardTitle className="text-sm">Invoice #{invoice.id}</CardTitle>
              <CardDescription className="font-semibold">
                {invoice.amount}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}
