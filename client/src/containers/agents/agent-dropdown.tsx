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
import { Bot, Copy, Plus } from "lucide-react";
import { useState } from "react";

type AgentType = "new" | "from-template" | null;

/**
 * AgentDropdown - Migrated from /old/src/containers/agents/agent-dropdown.tsx
 * Phase 7 Task P7-T07
 * TODO: Implement CreateAgentCustomForm and template selector
 */
export function AgentDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<AgentType>(null);

  const config = {
    new: {
      title: "Create New Custom Agent",
      description: "Build an agent from scratch.",
      form: <div />, // TODO: Implement CreateAgentCustomForm
    },
    "from-template": {
      title: "Create Agent From Template",
      description: "Use a pre-defined template to create an agent.",
      form: <div />, // TODO: Implement AgentTemplateSelector
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: AgentType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Create Agent
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("new")}>
              <Bot className="h-4 w-4 mr-2" />
              New
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("from-template")}>
              <Copy className="h-4 w-4 mr-2" />
              From Template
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
