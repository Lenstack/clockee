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
import { DropdownContainer } from "@/containers/scheduling/dropdown-container";
import { useAppointments } from "@/hooks/use-scheduling";
import { SchedulingPageSkeleton } from "@/skeletons/scheduling";
import {
  Calendar as CalendarIcon,
  Clock,
  MoreHorizontal,
  Plus,
  Search,
  Users,
} from "lucide-react";

export const SchedulingPage = () => {
  const { data, isLoading, error } = useAppointments(1, 10);

  if (isLoading) {
    return <SchedulingPageSkeleton />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-destructive mb-4">Failed to load appointments</p>
          <p className="text-sm text-muted-foreground">{error.message}</p>
        </div>
      </div>
    );
  }

  const appointments = data?.appointments || [];
  const hasAppointments = appointments.length > 0;

  const stats = {
    total: appointments.length,
    scheduled: appointments.filter((a) => a.status === "scheduled").length,
    completed: appointments.filter((a) => a.status === "completed").length,
    cancelled: appointments.filter((a) => a.status === "cancelled").length,
  };

  return (
    <div className="p-4 space-y-6">
      <div className="flex justify-between items-center gap-4">
        <InputGroup className="max-w-sm">
          <InputGroupInput placeholder="Search appointments..." />
          <InputGroupAddon>
            <Search className="h-4 w-4" />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownContainer />
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total
              </CardTitle>
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardDescription className="text-3xl font-bold mt-2">
              {stats.total}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Scheduled
              </CardTitle>
              <Clock className="h-4 w-4 text-blue-500" />
            </div>
            <CardDescription className="text-3xl font-bold mt-2 text-blue-500">
              {stats.scheduled}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Completed
              </CardTitle>
              <Badge variant="default" className="bg-green-500">
                ✓
              </Badge>
            </div>
            <CardDescription className="text-3xl font-bold mt-2 text-green-500">
              {stats.completed}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Cancelled
              </CardTitle>
              <Badge variant="secondary" className="bg-red-500">
                ✕
              </Badge>
            </div>
            <CardDescription className="text-3xl font-bold mt-2 text-red-500">
              {stats.cancelled}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      {hasAppointments ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {appointments.map((appointment) => (
            <Card
              key={appointment.id}
              className="shadow-sm hover:shadow-md transition-shadow"
            >
              <CardHeader className="pb-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base font-semibold">
                      {appointment.service_id || "Service"}
                    </CardTitle>
                    <Badge
                      variant={
                        appointment.status === "completed"
                          ? "default"
                          : appointment.status === "cancelled"
                            ? "destructive"
                            : "secondary"
                      }
                      className="capitalize"
                    >
                      {appointment.status}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Users className="h-4 w-4" />
                    <span>{appointment.customer_id || "Customer"}</span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarIcon className="h-4 w-4" />
                    <span>
                      {new Date(appointment.start_time).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>
                      {new Date(appointment.start_time).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      –{" "}
                      {new Date(appointment.end_time).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {appointment.timezone && (
                    <div className="text-xs text-muted-foreground">
                      Timezone: {appointment.timezone}
                    </div>
                  )}

                  {appointment.location_type && (
                    <Badge variant="outline" className="capitalize text-xs">
                      {appointment.location_type}
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardFooter className="flex justify-between border-t pt-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    {appointment.booking_page_id || "appointment"}
                  </Badge>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem>View Details</DropdownMenuItem>
                    <DropdownMenuItem>Reschedule</DropdownMenuItem>
                    {appointment.status !== "cancelled" && (
                      <DropdownMenuItem className="text-destructive">
                        Cancel
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="shadow-none">
          <CardHeader className="text-center">
            <div className="flex flex-col items-center justify-center py-12">
              <CalendarIcon className="h-16 w-16 text-muted-foreground mb-4" />
              <CardTitle className="text-xl mb-2">
                No appointments yet
              </CardTitle>
              <CardDescription className="max-w-sm">
                You don't have any scheduled appointments. Create your first
                appointment to get started.
              </CardDescription>
              <Button className="mt-6">
                <Plus className="h-4 w-4 mr-2" />
                Create Appointment
              </Button>
            </div>
          </CardHeader>
        </Card>
      )}
    </div>
  );
};
