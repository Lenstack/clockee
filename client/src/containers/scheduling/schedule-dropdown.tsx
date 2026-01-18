"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Plus,
  User,
  Users,
  RefreshCw,
  NetworkIcon,
  CalendarPlus,
  ListChecks,
} from "lucide-react";

// Importa aquí tus formularios
import { OneOnOneAppointmentForm } from "@/forms/scheduling/one-on-one";
import { GroupAppointmentForm } from "@/forms/scheduling/group";
import { RoundRobinAppointmentForm } from "@/forms/scheduling/round-robin";
import { CollectiveAppointmentForm } from "@/forms/scheduling/collective";
import { OneOffMeetingAppointmentForm } from "@/forms/scheduling/one-off-meeting";
import { MeetingPollForm } from "@/forms/scheduling/meeting-poll";

type ScheduleType =
  | "one-on-one"
  | "group"
  | "round-robin"
  | "collective"
  | "one-off"
  | "meeting-poll"
  | null;

export function ScheduleDropdown() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ScheduleType>(null);

  const config = {
    "one-on-one": {
      title: "Schedule One-on-One",
      description: "Schedule a one-on-one meeting with a mentor or a mentee.",
      form: <OneOnOneAppointmentForm />,
    },
    group: {
      title: "Schedule Group Meeting",
      description: "Schedule a meeting with multiple participants.",
      form: <GroupAppointmentForm />,
    },
    "round-robin": {
      title: "Schedule Round Robin",
      description: "Distribute meetings fairly among team members.",
      form: <RoundRobinAppointmentForm />,
    },
    collective: {
      title: "Schedule Collective",
      description: "Coordinate availability across the entire team.",
      form: <CollectiveAppointmentForm />,
    },
    "one-off": {
      title: "Schedule One-off Meeting",
      description: "Create a single meeting without recurring settings.",
      form: <OneOffMeetingAppointmentForm />,
    },
    "meeting-poll": {
      title: "Create Meeting Poll",
      description: "Let participants vote on the best time.",
      form: <MeetingPollForm />,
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

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          {currentConfig && (
            <>
              <SheetHeader>
                <SheetTitle>{currentConfig.title}</SheetTitle>
                <SheetDescription>{currentConfig.description}</SheetDescription>
              </SheetHeader>

              <div className="mt-6">{currentConfig.form}</div>

              <SheetFooter className="mt-8">
                <SheetClose asChild>
                  <Button variant="outline">Close</Button>
                </SheetClose>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
