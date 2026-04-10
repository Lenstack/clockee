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
import { Link2, MessageCircle, Plus } from "lucide-react";
import { useState } from "react";

type ReviewType = "by-link" | "by-chat" | null;

/**
 * ReviewDropdown - Migrated from /old/src/containers/reviews/review-dropdown.tsx
 * Phase 7 Task P7-T03
 * TODO: Implement actual form components for each review type
 */
export function ReviewDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ReviewType>(null);

  const config = {
    "by-link": {
      title: "Create Review by Link",
      description: "Generate a review request using a shareable link.",
      form: <div />, // TODO: Implement ReviewByLinkForm
    },
    "by-chat": {
      title: "Create Review by Chat",
      description: "Send a review request directly through chat/messaging.",
      form: <div />, // TODO: Implement ReviewByChatForm
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: ReviewType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Create Review
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("by-link")}>
              <Link2 className="h-4 w-4 mr-2" />
              By Link
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("by-chat")}>
              <MessageCircle className="h-4 w-4 mr-2" />
              By Chat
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
