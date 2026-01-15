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
import {
  Globe,
  Map,
  MapPin,
  MoreHorizontal,
  Plus,
  Search,
  Trash,
} from "lucide-react";

export default function LocationsPage() {
  const locations = [
    {
      id: "loc_1",
      name: "Consultorio Chapinero",
      address: "Cra. 13 #85-45, Bogotá",
      timezone: "America/Bogota",
      type: "physical",
      active: true,
    },
    {
      id: "loc_2",
      name: "Sucursal El Poblado",
      address: "Cl. 10 #43E-135, Medellín",
      timezone: "America/Bogota",
      type: "physical",
      active: true,
    },
    {
      id: "loc_3",
      name: "Videollamada",
      description: "Google Meet / Zoom",
      timezone: "America/Bogota",
      type: "virtual",
      active: true,
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search location..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create location
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Map className="h-4 w-4" />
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
            <CardTitle className="text-sm">Localizaciones</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {locations.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Físicas</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {locations.filter((l) => l.type === "physical").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Virtuales</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {locations.filter((l) => l.type === "virtual").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Activas</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {locations.filter((l) => l.active).length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {locations.map((location) => (
          <Card key={location.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">{location.name}</CardTitle>

                {location.type === "physical" && (
                  <CardDescription>{location.address}</CardDescription>
                )}

                {location.type === "virtual" && (
                  <CardDescription>{location.description}</CardDescription>
                )}

                <div className="text-xs text-muted-foreground">
                  Zona horaria: {location.timezone}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Button variant="secondary" size="icon">
                  {location.type === "physical" && (
                    <MapPin className="h-4 w-4" />
                  )}
                  {location.type === "virtual" && <Globe className="h-4 w-4" />}
                </Button>
                <Badge variant="secondary" className="text-xs capitalize">
                  {location.type}
                </Badge>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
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
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
