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
import { ChevronDown, Gift, Hand, Plus, Repeat, Search } from "lucide-react";

export default function ServicesPage() {
  return (
    <div className="p-4 space-y-8">
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-xl font-bold">Services</h1>
      </div>
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search service..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <Button variant="outline">
            <Plus className="w-4 h-4" />
            Create Service
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Hand className="h-4 w-4" />
                  One-time
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Repeat className="h-4 w-4" />
                  Recurring
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Gift className="h-4 w-4" />
                  Subscription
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
