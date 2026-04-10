/**
 * MemberDropdown - Migrated from /old/src/containers/members/member-dropdown.tsx
 * Phase 7 Task P7-T05, updated in Phase 4 to include InviteMemberForm
 */

import { CustomSheet } from "@/components/business/custom-sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SheetClose } from "@/components/ui/sheet";
import { InviteMemberForm } from "@/forms/settings/invite-member-form";
import { Plus } from "lucide-react";
import { useState } from "react";

type MemberInvitationType = "new-invitation" | null;

export function MemberDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<MemberInvitationType>(null);

  const config = {
    "new-invitation": {
      title: "Send New Invitation",
      description: "Invite a new member to join your team or organization.",
      form: <InviteMemberForm />,
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: MemberInvitationType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Invite Member
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("new-invitation")}>
              <Plus className="h-4 w-4 mr-2" />
              New Invitation
            </DropdownMenuItem>
          </DropdownMenuGroup>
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
