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
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { PaymentDropdown } from "@/containers/payments/payment-dropdown";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { MoreHorizontal, Search } from "lucide-react";
import { useEffect, useState } from "react";

export const PaymentsPage = () => {
  const [payments, setPayments] = useState<entities.Payment[]>([]);

  const getPayments = async () => {
    try {
      const api = await createServerApi("private");
      const { payments } = await api.payments.GetPayments({});
      setPayments(payments);
    } catch (error) {
      console.error(error);
      return [];
    }
  };

  useEffect(() => {
    getPayments();
  }, []);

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
          <PaymentDropdown />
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
                  Status: {payment.status}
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
};
