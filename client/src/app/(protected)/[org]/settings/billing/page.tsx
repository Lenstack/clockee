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
      amount: 150,
      date: "2023-01-15",
      pdfUrl: "/pdf/invoice1.pdf",
    },
    {
      id: "2",
      status: "Pending",
      amount: 250,
      date: "2023-02-10",
      pdfUrl: "/pdf/invoice2.pdf",
    },
    {
      id: "3",
      status: "Paid",
      amount: 300,
      date: "2023-03-05",
      pdfUrl: "/pdf/invoice3.pdf",
    },
    {
      id: "4",
      status: "Overdue",
      amount: 400,
      date: "2023-04-20",
      pdfUrl: "/pdf/invoice4.pdf",
    },
    {
      id: "5",
      status: "Paid",
      amount: 120,
      date: "2023-05-12",
      pdfUrl: "/pdf/invoice5.pdf",
    },
    {
      id: "6",
      status: "Pending",
      amount: 500,
      date: "2023-06-08",
      pdfUrl: "/pdf/invoice6.pdf",
    },
    {
      id: "7",
      status: "Cancelled",
      amount: 180,
      date: "2023-07-25",
      pdfUrl: "/pdf/invoice7.pdf",
    },
    {
      id: "8",
      status: "Paid",
      amount: 220,
      date: "2023-08-14",
      pdfUrl: "/pdf/invoice8.pdf",
    },
    {
      id: "9",
      status: "Pending",
      amount: 350,
      date: "2023-09-03",
      pdfUrl: "/pdf/invoice9.pdf",
    },
    {
      id: "10",
      status: "Paid",
      amount: 450,
      date: "2023-10-18",
      pdfUrl: "/pdf/invoice10.pdf",
    },
    {
      id: "11",
      status: "Overdue",
      amount: 280,
      date: "2023-11-07",
      pdfUrl: "/pdf/invoice11.pdf",
    },
    {
      id: "12",
      status: "Paid",
      amount: 600,
      date: "2023-12-22",
      pdfUrl: "/pdf/invoice12.pdf",
    },
    {
      id: "13",
      status: "Pending",
      amount: 190,
      date: "2024-01-09",
      pdfUrl: "/pdf/invoice13.pdf",
    },
    {
      id: "14",
      status: "Cancelled",
      amount: 320,
      date: "2024-02-16",
      pdfUrl: "/pdf/invoice14.pdf",
    },
    {
      id: "15",
      status: "Paid",
      amount: 410,
      date: "2024-03-11",
      pdfUrl: "/pdf/invoice15.pdf",
    },
    {
      id: "16",
      status: "Pending",
      amount: 270,
      date: "2024-04-04",
      pdfUrl: "/pdf/invoice16.pdf",
    },
    {
      id: "17",
      status: "Overdue",
      amount: 550,
      date: "2024-05-19",
      pdfUrl: "/pdf/invoice17.pdf",
    },
    {
      id: "18",
      status: "Paid",
      amount: 130,
      date: "2024-06-13",
      pdfUrl: "/pdf/invoice18.pdf",
    },
    {
      id: "19",
      status: "Pending",
      amount: 360,
      date: "2024-07-28",
      pdfUrl: "/pdf/invoice19.pdf",
    },
    {
      id: "20",
      status: "Cancelled",
      amount: 470,
      date: "2024-08-02",
      pdfUrl: "/pdf/invoice20.pdf",
    },
    {
      id: "21",
      status: "Paid",
      amount: 240,
      date: "2024-09-17",
      pdfUrl: "/pdf/invoice21.pdf",
    },
    {
      id: "22",
      status: "Overdue",
      amount: 380,
      date: "2024-10-06",
      pdfUrl: "/pdf/invoice22.pdf",
    },
    {
      id: "23",
      status: "Pending",
      amount: 510,
      date: "2024-11-21",
      pdfUrl: "/pdf/invoice23.pdf",
    },
    {
      id: "24",
      status: "Paid",
      amount: 160,
      date: "2024-12-10",
      pdfUrl: "/pdf/invoice24.pdf",
    },
    {
      id: "25",
      status: "Cancelled",
      amount: 290,
      date: "2025-01-25",
      pdfUrl: "/pdf/invoice25.pdf",
    },
    {
      id: "26",
      status: "Paid",
      amount: 420,
      date: "2025-02-14",
      pdfUrl: "/pdf/invoice26.pdf",
    },
    {
      id: "27",
      status: "Pending",
      amount: 330,
      date: "2025-03-09",
      pdfUrl: "/pdf/invoice27.pdf",
    },
    {
      id: "28",
      status: "Overdue",
      amount: 480,
      date: "2025-04-24",
      pdfUrl: "/pdf/invoice28.pdf",
    },
    {
      id: "29",
      status: "Paid",
      amount: 200,
      date: "2025-05-13",
      pdfUrl: "/pdf/invoice29.pdf",
    },
    {
      id: "30",
      status: "Pending",
      amount: 520,
      date: "2025-06-08",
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
