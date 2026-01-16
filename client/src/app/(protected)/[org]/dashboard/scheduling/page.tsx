import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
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
  CalendarClock,
  CalendarPlus,
  ListChecks,
  NetworkIcon,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  User,
  Users,
  UsersRound,
} from "lucide-react";

export default function SchedulingPage() {
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search schedule..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create Schedule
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

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Schedules</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Attendees</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Reviews</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Cancelled</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>One-on-One</CardTitle>
            <CardDescription>
              A private meeting between two participants
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <User className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Group</CardTitle>
            <CardDescription>
              One host meeting with multiple attendees
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Users className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Round Robin</CardTitle>
            <CardDescription>
              Attendees are assigned to available team members
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Shuffle className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Collective</CardTitle>
            <CardDescription>
              Multiple hosts attend the same meeting
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <UsersRound className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>One-off Meeting</CardTitle>
            <CardDescription>
              A single, non-reusable scheduling link
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <CalendarClock className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Meeting Poll</CardTitle>
            <CardDescription>
              Participants vote on preferred meeting times
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <ListChecks className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
