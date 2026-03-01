import { CopyButton } from "@/components/copy-button";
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
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { PLANS } from "@/constants/plans";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { ArrowUpRight, BadgeCheck, Plus, Scroll } from "lucide-react";
import { useEffect, useState } from "react";

export const BillingPage = () => {
  const [invoices, setInvoices] = useState<entities.Invoice[]>([]);

  const getInvoices = async () => {
    const api = await createServerApi("private");
    const { invoices } = await api.subscriptions.GetInvoices("");
    setInvoices(invoices);
  };

  useEffect(() => {
    getInvoices();
  }, []);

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
                <Badge
                  variant="secondary"
                  className="ml-2 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                >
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
            <CardTitle className="text-sm">
              Billing History
              <Badge
                variant="secondary"
                className="ml-2 bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300"
              >
                <BadgeCheck data-icon="inline-start" />
                {invoices && invoices.length > 0
                  ? "Available"
                  : "No billing history available"}
              </Badge>
            </CardTitle>
            <CardDescription className="font-semibold">
              This is the billing history of your organization.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {invoices.map((invoice, key) => (
          <Item variant="outline" key={key} className="bg-card">
            <ItemMedia variant="icon">
              <Scroll className="w-4 h-4" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>
                {invoice.Id.slice(0, 16)}... <CopyButton value={invoice.Id} />
              </ItemTitle>
              <ItemDescription>{invoice.Status}</ItemDescription>
              <ItemDescription>${invoice.AmountDue}</ItemDescription>
              <ItemDescription>{invoice.CreatedAt}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button variant="outline" size="icon-sm">
                <ArrowUpRight className="w-4 h-4" />
              </Button>
            </ItemActions>
          </Item>
        ))}
      </div>
    </div>
  );
};
