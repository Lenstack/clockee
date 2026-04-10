import { CustomSheet } from "@/components/custom-sheet";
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
import { CreateContactForm } from "@/forms/(contacts)/create";
import { CloudDownload, CloudUpload, Contact, Plus } from "lucide-react";
import { useState } from "react";

type ContactType = "new" | "import" | "export" | null;

export function ContactDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ContactType>(null);

  const config = {
    new: {
      title: "Create New Contact",
      description: "Add a new contact to your list.",
      form: <CreateContactForm />,
    },
    import: {
      title: "Import Contacts",
      description: "Import contacts from a file or another source.",
      form: <div />,
    },
    export: {
      title: "Export Contacts",
      description: "Export your contacts to a file.",
      form: <div />,
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: ContactType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Create Contact
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("new")}>
              <Contact className="h-4 w-4 mr-2" />
              New
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("import")}>
              <CloudUpload className="h-4 w-4 mr-2" />
              Import
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("export")}>
              <CloudDownload className="h-4 w-4 mr-2" />
              Export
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
