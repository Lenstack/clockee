import { Badge } from "@/components/ui/badge";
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
import { createServerApi } from "@/lib/wrapper";
import {
  CalendarSync,
  Hand,
  MoreHorizontal,
  Plus,
  Repeat,
  Search,
} from "lucide-react";

export default async function ServicesPage() {
  const api = await createServerApi("private");
  const servicesRes = await api.scheduling.GetServices({
    organization_id: "org-1",
  });

  console.log("services:", servicesRes);

  const services = [
    {
      id: "srv-1",
      organization_id: "org-1",

      name: "Initial Consultation",
      description: "First time consultation session",

      duration_minutes: 30,
      price: 5000,
      currency: "USD",

      is_active: true,
      requires_payment: true,
      location_type: "physical",

      metadata: {},

      created_at: "2026-01-10T12:00:00Z",
      updated_at: "2026-01-10T12:00:00Z",
    },
    {
      id: "srv-2",
      organization_id: "org-1",

      name: "Follow-up Call",
      description: "Virtual follow-up appointment",

      duration_minutes: 45,
      price: 7500,
      currency: "USD",

      is_active: true,
      requires_payment: true,
      location_type: "virtual",

      metadata: {},

      created_at: "2026-01-11T09:00:00Z",
      updated_at: "2026-01-11T09:00:00Z",
    },
    {
      id: "srv-3",
      organization_id: "org-1",

      name: "Free Intro Call",
      description: "Short introductory call",

      duration_minutes: 15,
      price: 0,
      currency: "USD",

      is_active: true,
      requires_payment: false,
      location_type: "virtual",

      metadata: {},

      created_at: "2026-01-12T08:00:00Z",
      updated_at: "2026-01-12T08:00:00Z",
    },
  ];

  return (
    <div className="p-4 space-y-4">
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

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Services</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {services.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {services.filter((s) => s.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Paid Services</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {services.filter((s) => s.requires_payment).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Avg. Duration</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {Math.round(
                services.reduce((acc, s) => acc + s.duration_minutes, 0) /
                  services.length,
              )}{" "}
              min
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {services.map((service) => (
          <Card key={service.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">{service.name}</CardTitle>

                <CardDescription>{service.description}</CardDescription>

                <div className="text-xs text-muted-foreground">
                  Duration: {service.duration_minutes} min
                </div>

                <div className="text-xs text-muted-foreground">
                  Price:{" "}
                  {service.price === 0
                    ? "Free"
                    : `${(service.price / 100).toFixed(2)} ${service.currency}`}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {service.is_active ? "Active" : "Inactive"}
                </Badge>

                <Badge variant="outline" className="capitalize">
                  {service.location_type ?? "unspecified"}
                </Badge>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>Duplicate</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    Archive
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
