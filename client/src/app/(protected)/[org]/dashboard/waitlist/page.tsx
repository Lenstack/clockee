import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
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
  Globe,
  ListCheck,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Trash,
} from "lucide-react";

export default function WaitlistPage() {
  const waitlists = [
    {
      id: "3f1c9b3a-9c6b-4d3e-8c91-1a9f4d3e2a01",
      priority: 2,
      notified: false,
      expires_at: "2026-02-01T23:59:59Z",
      preferred_date: "2026-01-20",
      preferred_time_start: "10:00",
      preferred_time_end: "12:00",
      notes: "Prefers morning appointments",

      customer: {
        id: "a1b2c3d4-1111-2222-3333-444455556666",
        name: "María González",
        email: "maria.gonzalez@email.com",
      },

      service: {
        id: "srv-001",
        name: "Haircut & Styling",
      },

      staff: {
        id: "stf-101",
        name: "Carlos Pérez",
      },
    },

    {
      id: "8b7d2f5e-2c3a-4e9d-9f61-77a3b2e90002",
      priority: 0,
      notified: true,
      expires_at: "2026-01-18T23:59:59Z",
      preferred_date: "2026-01-18",
      preferred_time_start: "15:00",
      preferred_time_end: "17:00",
      notes: null,

      customer: {
        id: "b7c8d9e0-aaaa-bbbb-cccc-ddddeeeeffff",
        name: "Juan Martínez",
        email: "juan.martinez@email.com",
      },

      service: {
        id: "srv-002",
        name: "Dental Cleaning",
      },

      staff: null,
    },

    {
      id: "c4d5e6f7-8888-9999-aaaa-bbbbccccdddd",
      priority: 5,
      notified: false,
      expires_at: "2026-01-15T12:00:00Z",
      preferred_date: null,
      preferred_time_start: null,
      preferred_time_end: null,
      notes: "Urgent request, flexible schedule",

      customer: {
        id: "c1112222-3333-4444-5555-666677778888",
        name: "Lucía Fernández",
        email: "lucia.fernandez@email.com",
      },

      service: {
        id: "srv-003",
        name: "Massage Therapy",
      },

      staff: {
        id: "stf-202",
        name: "Ana López",
      },
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search waitlist..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create waitlist
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <ListCheck className="h-4 w-4" />
                  New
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
            <CardTitle className="text-sm">Total Waitlist</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Notified</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">High Priority</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              4
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {waitlists.map((waitlist) => (
          <Card key={waitlist.id} className="shadow-none">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <CardTitle className="text-base">
                    {waitlist.customer.name}
                  </CardTitle>
                  <CardDescription>{waitlist.service.name}</CardDescription>
                </div>

                <div className="flex gap-2">
                  {waitlist.priority > 0 && (
                    <Badge variant="destructive">
                      Priority {waitlist.priority}
                    </Badge>
                  )}

                  {waitlist.notified ? (
                    <Badge variant="secondary">Notified</Badge>
                  ) : (
                    <Badge>Waiting</Badge>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="h-32 space-y-2 text-sm text-muted-foreground">
              {waitlist.preferred_date && (
                <div>Date: {waitlist.preferred_date}</div>
              )}

              {(waitlist.preferred_time_start ||
                waitlist.preferred_time_end) && (
                <div>
                  Time: {waitlist.preferred_time_start} –{" "}
                  {waitlist.preferred_time_end}
                </div>
              )}

              {waitlist.staff?.name && (
                <div>Preferred staff: {waitlist.staff.name}</div>
              )}

              {waitlist.notes && (
                <div className="italic">“{waitlist.notes}”</div>
              )}
            </CardContent>

            <CardFooter className="flex justify-between border-t">
              <Button variant="secondary" size="icon">
                <Settings className="h-4 w-4" />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    variant="destructive"
                    className="flex items-center gap-2"
                  >
                    <Trash className="h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
