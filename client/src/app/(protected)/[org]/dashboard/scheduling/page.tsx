import { Badge } from "@/components/ui/badge";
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
import { createApi } from "@/lib/client";
import {
  CalendarPlus,
  ListChecks,
  MoreHorizontal,
  NetworkIcon,
  Plus,
  RefreshCw,
  Search,
  User,
  Users,
} from "lucide-react";

export default async function SchedulingPage() {
  const api = createApi("server");
  const appointmentsRes = await api.scheduling.GetAppointments({
    CustomerId: "cust-1",
    OrganizationId: "org-1",
    ServiceId: "srv-1",
    StaffId: "staff-1",
    StartDate: "2026-01-15T14:00:00Z",
    EndDate: "2026-01-15T14:30:00Z",
    Status: "confirmed",
  });

  const appointments = [
    {
      id: "a1",
      organization_id: "org-1",
      customer_id: "cust-1",
      staff_id: "staff-1",
      service_id: "srv-1",

      title: "Initial Consultation",
      description: "First time consultation",

      start_time: "2026-01-15T14:00:00Z",
      end_time: "2026-01-15T14:30:00Z",
      timezone: "America/Mexico_City",

      location: "Main Office",
      location_type: "physical",

      status: "confirmed",

      confirmed_at: "2026-01-14T18:00:00Z",

      meeting_url: null,

      custom_fields: {},
      metadata: {},

      created_at: "2026-01-10T12:00:00Z",
      updated_at: "2026-01-14T18:00:00Z",
    },
    {
      id: "a2",
      organization_id: "org-1",
      customer_id: "cust-2",
      staff_id: "staff-2",
      service_id: "srv-2",

      title: "Follow-up Call",
      description: "Virtual follow-up meeting",

      start_time: "2026-01-16T16:00:00Z",
      end_time: "2026-01-16T16:45:00Z",
      timezone: "America/Mexico_City",

      location_type: "virtual",
      meeting_url: "https://meet.example.com/abc",

      status: "scheduled",

      custom_fields: {},
      metadata: {},

      created_at: "2026-01-11T09:00:00Z",
      updated_at: "2026-01-11T09:00:00Z",
    },
  ];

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
            <CardTitle className="text-sm">Total Appointments</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {appointments.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Scheduled</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {appointments.filter((a) => a.status === "scheduled").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Completed</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {appointments.filter((a) => a.status === "completed").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Cancelled</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {appointments.filter((a) => a.status === "cancelled").length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {appointments.map((appointment) => (
          <Card key={appointment.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">{appointment.title}</CardTitle>

                <CardDescription>{appointment.description}</CardDescription>

                <div className="text-xs text-muted-foreground">
                  {new Date(appointment.start_time).toLocaleString()} –{" "}
                  {new Date(appointment.end_time).toLocaleTimeString()}
                </div>

                <div className="text-xs text-muted-foreground">
                  Timezone: {appointment.timezone}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {appointment.status}
                </Badge>

                <Badge variant="outline" className="capitalize">
                  {appointment.location_type ?? "unspecified"}
                </Badge>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem variant="destructive">
                    Cancel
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
