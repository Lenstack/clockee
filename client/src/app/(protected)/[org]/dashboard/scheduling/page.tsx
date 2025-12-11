import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  CalendarPlus,
  ChevronDownIcon,
  ListChecks,
  NetworkIcon,
  Plus,
  RefreshCw,
  Search,
  User,
  Users,
} from "lucide-react";

export default function SchedulingPage() {
  return (
    <div className="pt-32 p-8 space-y-8">
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-xl font-bold">Scheduling</h1>
      </div>
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <Button variant="outline">
            <Plus className="w-4 h-4" />
            Create Schedule
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <ChevronDownIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <User className="h-4 w-4" />
                  One on One
                </DropdownMenuItem>

                <DropdownMenuItem>
                  <Users className="h-4 w-4" />
                  Group
                </DropdownMenuItem>

                <DropdownMenuItem>
                  <RefreshCw className="h-4 w-4" />
                  Round Robin
                </DropdownMenuItem>

                <DropdownMenuItem>
                  <NetworkIcon className="h-4 w-4" />
                  Collective
                </DropdownMenuItem>

                <DropdownMenuItem>
                  <CalendarPlus className="h-4 w-4" />
                  One off meeting
                </DropdownMenuItem>

                <DropdownMenuItem>
                  <ListChecks className="h-4 w-4" />
                  Meeting poll
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
      <div></div>
    </div>
  );
}
