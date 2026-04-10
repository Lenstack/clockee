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
import { CalendarSync, Hand, Plus, Repeat } from "lucide-react";
import { useState } from "react";
import { CustomSheet } from "@/components/custom-sheet";

type ServiceType = "one-time" | "recurring" | "subscription" | null;

export function ServiceDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ServiceType>(null);

  const config = {
    "one-time": {
      title: "Create One-time Service",
      description: "A service performed once for a specific task or need.",
      form: <div />,
    },
    recurring: {
      title: "Create Recurring Service",
      description: "A service that repeats periodically based on a schedule.",
      form: <div />,
    },
    subscription: {
      title: "Create Subscription Service",
      description: "An ongoing service with a subscription-based model.",
      form: <div />,
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: ServiceType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Create Service
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("one-time")}>
              <Hand className="h-4 w-4 mr-2" />
              One-time
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("recurring")}>
              <Repeat className="h-4 w-4 mr-2" />
              Recurring
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("subscription")}>
              <CalendarSync className="h-4 w-4 mr-2" />
              Subscription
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
