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
  Calendar,
  Calendar1,
  CalendarDays,
  List,
  User,
  Users,
} from "lucide-react";

export default function CalendarPage() {
  return (
    <div className="p-4 space-y-8">
      <div className="flex justify-end items-center gap-4">
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Users />
                Staff
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <User className="h-4 w-4" />
                  Admin
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Calendar />
                Views
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Calendar1 className="h-4 w-4" />
                  Day
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CalendarDays className="h-4 w-4" />
                  Week
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CalendarDays className="h-4 w-4" />
                  Month
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <List className="h-4 w-4" />
                  List
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>30 Minute Metting</CardTitle>
            <CardDescription>30 Min * Google Meet * One By One</CardDescription>
            <CardDescription>Mon 15, 09:00 - 17:00</CardDescription>
          </CardHeader>
          <CardFooter></CardFooter>
        </Card>
        <Card>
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
