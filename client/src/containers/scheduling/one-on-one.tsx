import { CustomSheet } from "@/components/custom-sheet";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import { OneOnOneAppointmentForm } from "@/forms/scheduling/one-on-one";
import { Clock } from "lucide-react";

export const OneOnOneContainer = ({}: {}) => {
  return (
    <CustomSheet
      trigger={
        <Button variant="outline" size="icon" className="rounded-full">
          <Clock className="w-4 h-4" />
        </Button>
      }
      title="Schedule One-on-One"
      description="Schedule a one-on-one meeting with a mentor or a mentee."
      footer={
        <SheetClose asChild>
          <Button variant="outline">Close</Button>
        </SheetClose>
      }
    >
      <OneOnOneAppointmentForm />
    </CustomSheet>
  );
};
