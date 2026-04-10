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
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScheduleDropdown } from "@/containers/scheduling/schedule-dropdown";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { MoreHorizontal, Search } from "lucide-react";
import { useEffect, useState } from "react";

export const SchedulingPage = () => {
  const [appointments, setAppointments] = useState<entities.Appointment[]>([]);

  const getAppointments = async () => {
    try {
      const api = await createServerApi("private");
      const { appointments } = await api.scheduling.GetAppointments({
        CustomerId: "cust-1",
        OrganizationId: "org-1",
        ServiceId: "srv-1",
        StaffId: "staff-1",
        StartDate: "2026-01-15T14:00:00Z",
        EndDate: "2026-01-15T14:30:00Z",
        Status: "confirmed",
      });
      setAppointments(appointments);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    getAppointments();
  }, []);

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
          <ScheduleDropdown />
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
};
