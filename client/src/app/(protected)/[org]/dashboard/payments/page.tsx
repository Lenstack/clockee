import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { createServerApi } from "@/lib/wrapper";
import {
  Banknote,
  CreditCard,
  Landmark,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";

export default async function PaymentsPage() {
  const api = await createServerApi("private");
  const paymentsRes = await api.payments.GetPayments();

  const payments = [
    {
      id: "p1",
      organization_id: "org-1",
      appointment_id: "a1",
      customer_id: "cust-1",

      amount: 5000,
      currency: "USD",

      status: "paid",
      method: "card",

      provider: "stripe",
      provider_payment_id: "pi_123",

      paid_at: "2026-01-14T18:05:00Z",

      metadata: {},

      created_at: "2026-01-14T18:00:00Z",
      updated_at: "2026-01-14T18:05:00Z",
    },
    {
      id: "p2",
      organization_id: "org-1",
      appointment_id: "a2",
      customer_id: "cust-2",

      amount: 7500,
      currency: "USD",

      status: "pending",
      method: "card",

      provider: "stripe",

      metadata: {},

      created_at: "2026-01-15T10:00:00Z",
      updated_at: "2026-01-15T10:00:00Z",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search payment..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create payment
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <CreditCard className="h-4 w-4" />
                  Credit Card
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Banknote className="h-4 w-4" />
                  Cash
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Landmark className="h-4 w-4" />
                  Payment Link
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Payments</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {payments.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Paid</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {payments.filter((p) => p.status === "paid").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Pending</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {payments.filter((p) => p.status === "pending").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Revenue</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              $
              {payments
                .filter((p) => p.status === "paid")
                .reduce((acc, p) => acc + p.amount, 0) / 100}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {payments.map((payment) => (
          <Card key={payment.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">
                  Payment #{payment.id.slice(0, 6)}
                </CardTitle>

                <CardDescription>
                  Appointment: {payment.appointment_id}
                </CardDescription>

                <div className="text-xs text-muted-foreground">
                  Amount: {(payment.amount / 100).toFixed(2)} {payment.currency}
                </div>

                <div className="text-xs text-muted-foreground">
                  Method: {payment.method ?? "—"} · Provider:{" "}
                  {payment.provider ?? "—"}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <Badge variant="secondary" className="capitalize">
                {payment.status}
              </Badge>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>View</DropdownMenuItem>
                  <DropdownMenuItem>Invoice</DropdownMenuItem>

                  {payment.status === "paid" && (
                    <DropdownMenuItem variant="destructive">
                      Refund
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
