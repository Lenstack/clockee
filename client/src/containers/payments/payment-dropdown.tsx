import { CustomSheet } from "@/components/business/custom-sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SheetClose } from "@/components/ui/sheet";
import { Banknote, CreditCard, Landmark, Plus } from "lucide-react";
import { useState } from "react";

type PaymentType = "credit-card" | "cash" | "payment-link" | null;

/**
 * PaymentDropdown - Migrated from /old/src/containers/payments/payment-dropdown.tsx
 * Phase 7 Task P7-T02
 * TODO: Implement actual form components for each payment type
 */
export function PaymentDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<PaymentType>(null);

  const config = {
    "credit-card": {
      title: "Create Credit Card Payment",
      description: "Process a payment using a credit card.",
      form: <div />, // TODO: Implement CreditCardPaymentForm
    },
    cash: {
      title: "Create Cash Payment",
      description: "Record a cash payment transaction.",
      form: <div />, // TODO: Implement CashPaymentForm
    },
    "payment-link": {
      title: "Create Payment Link",
      description: "Generate a link for payment.",
      form: <div />, // TODO: Implement PaymentLinkForm
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: PaymentType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Create Payment
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("credit-card")}>
              <CreditCard className="h-4 w-4 mr-2" />
              Credit Card
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("cash")}>
              <Banknote className="h-4 w-4 mr-2" />
              Cash
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("payment-link")}>
              <Landmark className="h-4 w-4 mr-2" />
              Payment Link
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
        </DropdownMenuContent>
      </DropdownMenu>
      <CustomSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={currentConfig?.title ?? ""}
        description={currentConfig?.description ?? ""}
        footer={
          <SheetClose asChild>
            <Button variant="outline">Close</Button>
          </SheetClose>
        }
      >
        {currentConfig && currentConfig.form}
      </CustomSheet>
    </>
  );
}
