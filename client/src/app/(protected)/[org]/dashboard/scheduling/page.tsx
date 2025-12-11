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
import { ChevronDownIcon, Plus, Search } from "lucide-react";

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
                <DropdownMenuItem>One on One</DropdownMenuItem>
                <DropdownMenuItem>Group</DropdownMenuItem>
                <DropdownMenuItem>Round Robin</DropdownMenuItem>
                <DropdownMenuItem>Collective</DropdownMenuItem>
                <DropdownMenuItem>One off meeting</DropdownMenuItem>
                <DropdownMenuItem>Meeting poll</DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
    </div>
  );
}
