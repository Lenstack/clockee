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
  CalendarPlus,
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
    <div className="p-4 space-y-8">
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
      <div className="grid md:grid-cols-3 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
      </div>
    </div>
  );
}
