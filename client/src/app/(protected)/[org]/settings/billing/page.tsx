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
import { createServerApi } from "@/lib/wrapper";
import { ArrowUpRight, BadgeCheck, Plus, Scroll } from "lucide-react";

export default async function BillingPage() {
  const api = await createServerApi("private");

  const invoices = [
    {
      id: "inv_d299a6ed-8e8a-4482-996b-a6a52ffeaf04",
      plan: "Basic",
      status: "Overdue",
      amount: 126,
      paymentMethod: "PayPal",
      date: "2023-01-15",
      pdfUrl: "/pdf/invoice1.pdf",
    },
    {
      id: "inv_e12ec3dd-495f-4432-804d-dae268d7382c",
      plan: "Standard",
      status: "Paid",
      amount: 255,
      paymentMethod: "Google Pay",
      date: "2023-01-27",
      pdfUrl: "/pdf/invoice2.pdf",
    },
    {
      id: "inv_bb78835f-8283-416b-aead-c3816cb1d379",
      plan: "Basic",
      status: "Paid",
      amount: 228,
      paymentMethod: "Credit Card",
      date: "2023-02-08",
      pdfUrl: "/pdf/invoice3.pdf",
    },
    {
      id: "inv_903ec043-4857-403f-beca-e2611bd8837c",
      plan: "Basic",
      status: "Pending",
      amount: 175,
      paymentMethod: "Apple Pay",
      date: "2023-02-20",
      pdfUrl: "/pdf/invoice4.pdf",
    },
    {
      id: "inv_2e60826c-21de-459e-ae75-7259e6e29901",
      plan: "Basic",
      status: "Cancelled",
      amount: 170,
      paymentMethod: "PayPal",
      date: "2023-03-04",
      pdfUrl: "/pdf/invoice5.pdf",
    },
    {
      id: "inv_99200bc0-dc40-40fb-ab81-a3981eaf38ad",
      plan: "Enterprise",
      status: "Paid",
      amount: 541,
      paymentMethod: "PayPal",
      date: "2023-03-16",
      pdfUrl: "/pdf/invoice6.pdf",
    },
    {
      id: "inv_c18daeed-4ffc-4135-8068-631d56a90c46",
      plan: "Enterprise",
      status: "Overdue",
      amount: 557,
      paymentMethod: "PayPal",
      date: "2023-03-28",
      pdfUrl: "/pdf/invoice7.pdf",
    },
    {
      id: "inv_156852b0-3852-47bc-9fc5-6c6f2cd15627",
      plan: "Standard",
      status: "Paid",
      amount: 306,
      paymentMethod: "Credit Card",
      date: "2023-04-09",
      pdfUrl: "/pdf/invoice8.pdf",
    },
    {
      id: "inv_48117aa8-6652-453c-aa31-60cb92988ec1",
      plan: "Enterprise",
      status: "Overdue",
      amount: 494,
      paymentMethod: "Bank Transfer",
      date: "2023-04-21",
      pdfUrl: "/pdf/invoice9.pdf",
    },
    {
      id: "inv_5149d95e-2c39-407b-8c83-80341da4cd93",
      plan: "Premium",
      status: "Cancelled",
      amount: 331,
      paymentMethod: "Apple Pay",
      date: "2023-05-03",
      pdfUrl: "/pdf/invoice10.pdf",
    },
    {
      id: "inv_d2fc4d70-c02e-4d88-afd3-0390cae56ce6",
      plan: "Basic",
      status: "Paid",
      amount: 216,
      paymentMethod: "Apple Pay",
      date: "2023-05-15",
      pdfUrl: "/pdf/invoice11.pdf",
    },
    {
      id: "inv_2022ed62-5060-4011-a6d0-3fa5d606b9db",
      plan: "Premium",
      status: "Pending",
      amount: 412,
      paymentMethod: "Google Pay",
      date: "2023-05-27",
      pdfUrl: "/pdf/invoice12.pdf",
    },
    {
      id: "inv_1e8e25c0-27b1-41b9-a2eb-f3fe715864ad",
      plan: "Basic",
      status: "Pending",
      amount: 131,
      paymentMethod: "Bank Transfer",
      date: "2023-06-08",
      pdfUrl: "/pdf/invoice13.pdf",
    },
    {
      id: "inv_b114e56d-cb5a-4d04-a417-9fb31066e34a",
      plan: "Basic",
      status: "Paid",
      amount: 179,
      paymentMethod: "Debit Card",
      date: "2023-06-20",
      pdfUrl: "/pdf/invoice14.pdf",
    },
    {
      id: "inv_a0dbdc8a-f30a-4b67-acc5-2ce7a5719a5b",
      plan: "Premium",
      status: "Overdue",
      amount: 436,
      paymentMethod: "PayPal",
      date: "2023-07-02",
      pdfUrl: "/pdf/invoice15.pdf",
    },
    {
      id: "inv_f58cfab3-9c8f-4a59-9e22-199d04221457",
      plan: "Premium",
      status: "Pending",
      amount: 410,
      paymentMethod: "Google Pay",
      date: "2023-07-14",
      pdfUrl: "/pdf/invoice16.pdf",
    },
    {
      id: "inv_249abd8b-d761-4664-ae87-b5197f4f2bae",
      plan: "Premium",
      status: "Pending",
      amount: 338,
      paymentMethod: "Apple Pay",
      date: "2023-07-26",
      pdfUrl: "/pdf/invoice17.pdf",
    },
    {
      id: "inv_c50a1a95-6043-487b-b94f-5fac4f03feed",
      plan: "Standard",
      status: "Cancelled",
      amount: 261,
      paymentMethod: "Debit Card",
      date: "2023-08-07",
      pdfUrl: "/pdf/invoice18.pdf",
    },
    {
      id: "inv_cbdbb4f0-3652-465c-a0a7-c24c4cf4106a",
      plan: "Premium",
      status: "Overdue",
      amount: 376,
      paymentMethod: "Credit Card",
      date: "2023-08-19",
      pdfUrl: "/pdf/invoice19.pdf",
    },
    {
      id: "inv_9b52cadc-90c6-4901-befc-eca72bc9cf53",
      plan: "Standard",
      status: "Overdue",
      amount: 228,
      paymentMethod: "Debit Card",
      date: "2023-08-31",
      pdfUrl: "/pdf/invoice20.pdf",
    },
    {
      id: "inv_b2fb6c14-735d-4985-a7f6-88481ec52df6",
      plan: "Premium",
      status: "Pending",
      amount: 336,
      paymentMethod: "Apple Pay",
      date: "2023-09-12",
      pdfUrl: "/pdf/invoice21.pdf",
    },
    {
      id: "inv_423ad78e-789a-478e-b6d0-3eff9fb913d0",
      plan: "Premium",
      status: "Cancelled",
      amount: 374,
      paymentMethod: "Debit Card",
      date: "2023-09-24",
      pdfUrl: "/pdf/invoice22.pdf",
    },
    {
      id: "inv_2863801e-d3b6-41e8-8193-396b8143a932",
      plan: "Enterprise",
      status: "Overdue",
      amount: 506,
      paymentMethod: "PayPal",
      date: "2023-10-06",
      pdfUrl: "/pdf/invoice23.pdf",
    },
    {
      id: "inv_570c47f3-a663-4791-9150-c75aeb04ecf5",
      plan: "Standard",
      status: "Cancelled",
      amount: 287,
      paymentMethod: "Apple Pay",
      date: "2023-10-18",
      pdfUrl: "/pdf/invoice24.pdf",
    },
    {
      id: "inv_e01a48be-5f72-48a1-8b83-ec371b883c52",
      plan: "Enterprise",
      status: "Pending",
      amount: 562,
      paymentMethod: "PayPal",
      date: "2023-10-30",
      pdfUrl: "/pdf/invoice25.pdf",
    },
    {
      id: "inv_f19771be-9592-400e-8c3a-372d67c4ea2d",
      plan: "Enterprise",
      status: "Paid",
      amount: 493,
      paymentMethod: "Credit Card",
      date: "2023-11-11",
      pdfUrl: "/pdf/invoice26.pdf",
    },
    {
      id: "inv_eb40abdd-99f4-416e-ab00-a2df57671a42",
      plan: "Standard",
      status: "Cancelled",
      amount: 260,
      paymentMethod: "Apple Pay",
      date: "2023-11-23",
      pdfUrl: "/pdf/invoice27.pdf",
    },
    {
      id: "inv_f86c3367-1d8f-4a16-8714-6ce9cf2e751c",
      plan: "Basic",
      status: "Cancelled",
      amount: 218,
      paymentMethod: "Apple Pay",
      date: "2023-12-05",
      pdfUrl: "/pdf/invoice28.pdf",
    },
    {
      id: "inv_f3ee25d5-3827-4f1c-8426-db27fafbe750",
      plan: "Enterprise",
      status: "Paid",
      amount: 534,
      paymentMethod: "Google Pay",
      date: "2023-12-17",
      pdfUrl: "/pdf/invoice29.pdf",
    },
    {
      id: "inv_65f4ad5d-dcf3-4a27-8f8f-b68d23280a48",
      plan: "Basic",
      status: "Overdue",
      amount: 188,
      paymentMethod: "Credit Card",
      date: "2023-12-29",
      pdfUrl: "/pdf/invoice30.pdf",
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
                {invoice.id.slice(0, 16)}... <CopyButton value={invoice.id} />
              </ItemTitle>
              <ItemDescription>{invoice.status}</ItemDescription>
              <ItemDescription>${invoice.amount}</ItemDescription>
              <ItemDescription>{invoice.date}</ItemDescription>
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
}
