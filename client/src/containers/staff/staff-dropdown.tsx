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
import { Contact, Plus, UserCheck } from "lucide-react";
import { useState } from "react";

type StaffType = "temporal" | "member" | null;

/**
 * StaffDropdown - Migrated from /old/src/containers/staff/staff-dropdown.tsx
 * Phase 7 Task P7-T06
 * TODO: Implement forms for temporal and member staff types
 */
export function StaffDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<StaffType>(null);

  const config = {
    temporal: {
      title: "Add Temporary Staff",
      description:
        "Add a staff member with temporary / short-term access or role.",
      form: <div />, // TODO: Implement TemporalStaffForm
    },
    member: {
      title: "Add Staff Member",
      description: "Add a permanent or full team member to your staff list.",
      form: <div />, // TODO: Implement StaffMemberForm
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: StaffType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Add Staff
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("temporal")}>
              <Contact className="h-4 w-4 mr-2" />
              Temporal
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("member")}>
              <UserCheck className="h-4 w-4 mr-2" />
              Member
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
