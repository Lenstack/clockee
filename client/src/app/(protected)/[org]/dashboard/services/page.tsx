import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
  CardContent,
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
  MoreHorizontal,
  Plus,
  Repeat,
  Search,
  Settings,
  Trash,
} from "lucide-react";

export default function ServicesPage() {
  const services = [
    {
      id: "srv_1",
      name: "Consulta Inicial",
      slug: "consulta-inicial",
      description: "Evaluación inicial del paciente",
      type: "one-time", // recurring, one-time, subscription
      duration: 60,
      price: 50,
      currency: "USD",
      max_attendees: 1,
      location_type: "physical",
      is_active: true,
      is_public: true,
    },
    {
      id: "srv_2",
      name: "Consulta Seguimiento",
      slug: "consulta-seguimiento",
      description: "Seguimiento del paciente",
      type: "recurring", // recurring, one-time, subscription
      duration: 30,
      price: 30,
      currency: "USD",
      max_attendees: 1,
      location_type: "physical",
      is_active: true,
      is_public: true,
    },
    {
      id: "srv_3",
      name: "Consulta Seguimiento",
      slug: "consulta-seguimiento",
      description: "Seguimiento del paciente",
      type: "subscription", // recurring, one-time, subscription
      duration: 30,
      price: 30,
      currency: "USD",
      max_attendees: 1,
      location_type: "physical",
      is_active: true,
      is_public: true,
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
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Services</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive Services</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Pending Services</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              4
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {services.map((service) => (
          <Card key={service.id} className="shadow-none">
            <CardHeader>
              <CardTitle>{service.name}</CardTitle>
              <CardDescription>{service.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-1">
                <Badge variant="secondary">{service.type}</Badge>
              </div>
            </CardContent>
            <CardFooter className="flex items-center justify-between gap-4 border-t text-muted-foreground">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="icon">
                  {service.type === "subscription" ? (
                    <Repeat className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                </Button>
                <Button variant="secondary" size="icon">
                  <Settings className="h-4 w-4" />
                </Button>
              </div>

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
