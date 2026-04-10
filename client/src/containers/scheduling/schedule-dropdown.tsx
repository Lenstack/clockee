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
import {
  CalendarPlus,
  ListChecks,
  NetworkIcon,
  Plus,
  RefreshCw,
  User,
  Users,
} from "lucide-react";
import { useState } from "react";
import { CustomSheet } from "@/components/business/custom-sheet";

type ScheduleType =
  | "one-on-one"
  | "group"
  | "round-robin"
  | "collective"
  | "one-off"
  | "meeting-poll"
  | null;

/**
 * ScheduleDropdown - Migrated from /old/src/containers/scheduling/schedule-dropdown.tsx
 * Phase 7 Task P7-T01
 * TODO: Implement actual form components for each schedule type
 */
export function ScheduleDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ScheduleType>(null);

  const config = {
    "one-on-one": {
      title: "Schedule One-on-One",
      description: "Schedule a one-on-one meeting with a mentor or a mentee.",
      form: <div />, // TODO: Implement OneOnOneForm
    },
    group: {
      title: "Schedule Group Meeting",
      description: "Schedule a meeting with multiple participants.",
      form: <div />, // TODO: Implement GroupMeetingForm
    },
    "round-robin": {
      title: "Schedule Round Robin",
      description: "Distribute meetings fairly among team members.",
      form: <div />, // TODO: Implement RoundRobinForm
    },
    collective: {
      title: "Schedule Collective",
      description: "Coordinate availability across the entire team.",
      form: <div />, // TODO: Implement CollectiveForm
    },
    "one-off": {
      title: "Schedule One-off Meeting",
      description: "Create a single meeting without recurring settings.",
      form: <div />, // TODO: Implement OneOffForm
    },
    "meeting-poll": {
      title: "Create Meeting Poll",
      description: "Let participants vote on the best time.",
      form: <div />, // TODO: Implement MeetingPollForm
    },
  };

  const currentConfig = selectedType ? config[selectedType] : null;

  const handleSelect = (type: ScheduleType) => {
    setSelectedType(type);
    setSheetOpen(true);
  };

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="pl-2">
            <Plus className="w-4 h-4 mr-2" />
            Create Schedule
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="[--radius:1rem]">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => handleSelect("one-on-one")}>
              <User className="h-4 w-4 mr-2" />
              One on One
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("group")}>
              <Users className="h-4 w-4 mr-2" />
              Group
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("round-robin")}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Round Robin
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("collective")}>
              <NetworkIcon className="h-4 w-4 mr-2" />
              Collective
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("one-off")}>
              <CalendarPlus className="h-4 w-4 mr-2" />
              One off meeting
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => handleSelect("meeting-poll")}>
              <ListChecks className="h-4 w-4 mr-2" />
              Meeting poll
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
