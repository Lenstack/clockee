import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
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
  CalendarSync,
  Clock,
  Hand,
  Layers,
  Plus,
  Repeat,
  Search,
} from "lucide-react";

export default function ServicesPage() {
  return (
    <div className="p-4 space-y-8">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search service..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create Service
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
                  <CalendarSync className="h-4 w-4" />
                  Subscription
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* One-time Service */}
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>One-time Service</CardTitle>
            <CardDescription>
              A single session or standalone service
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Clock className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        {/* Recurring Service */}
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Recurring Service</CardTitle>
            <CardDescription>
              A service that repeats on a set schedule
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Repeat className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        {/* Subscription Service */}
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Subscription Service</CardTitle>
            <CardDescription>
              Ongoing access billed on a recurring basis
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Layers className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
