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
  Axe,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Trash,
} from "lucide-react";

export default function ResourcesPage() {
  const resources = [
    {
      id: "res_1",
      name: "Sala de Reuniones A",
      type: "room",
      capacity: 8,
      location: "Consultorio Chapinero",
      is_active: true,
    },
    {
      id: "res_2",
      name: "Equipo de Ultrasonido",
      type: "equipment",
      capacity: 1,
      location: "Sucursal El Poblado",
      is_active: true,
    },
    {
      id: "res_3",
      name: "Vehículo Servicio Técnico",
      type: "vehicle",
      capacity: 2,
      location: "Bogotá",
      is_active: false,
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search resource..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create resource
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Axe className="h-4 w-4" />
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
            <CardTitle className="text-sm">Recursos</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {resources.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Activos</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {resources.filter((r) => r.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Salas</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {resources.filter((r) => r.type === "room").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Equipos / Vehículos</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {
                resources.filter((r) =>
                  ["equipment", "vehicle"].includes(r.type),
                ).length
              }
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {resources.map((resource) => (
          <Card key={resource.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">{resource.name}</CardTitle>
                <CardDescription>{resource.location}</CardDescription>

                {resource.capacity && (
                  <div className="text-xs text-muted-foreground">
                    Capacidad: {resource.capacity}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-1">
                <Badge variant="secondary" className="text-xs capitalize">
                  {resource.type}
                </Badge>

                {!resource.is_active && (
                  <Badge variant="outline" className="text-xs">
                    Inactivo
                  </Badge>
                )}
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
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
                  <DropdownMenuItem>Edit</DropdownMenuItem>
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
