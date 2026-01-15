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
  Mail,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  PhoneCall,
  Plus,
  Search,
  Settings,
  Trash,
} from "lucide-react";

export default function LocationsPage() {
  const locations = [
    {
      id: 1,
      name: "Bogotá, Colombia",
      description: "Chapinero · GMT-5",
      type: "Physical",
      address: "Calle 93 #15-75, Chapinero Alto",
      phone: "+57 1 234 5678",
      email: "bogota@salon.com",
      is_active: true,
    },
    {
      id: 2,
      name: "Medellín, Colombia",
      description: "El Poblado · GMT-5",
      type: "Physical",
      address: "Carrera 43A #1-50, El Poblado",
      phone: "+57 4 987 6543",
      email: "medellin@salon.com",
      is_active: true,
    },
  ];

  const totalLocations = locations.length;
  const activeLocations = locations.filter((loc) => loc.is_active).length;
  const inactiveLocations = totalLocations - activeLocations;
  const physicalLocations = locations.filter(
    (loc) => loc.type === "Physical",
  ).length;

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Buscar ubicación..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Add Location
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Physical
                </DropdownMenuItem>
                <DropdownMenuItem className="flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Remote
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
            <CardTitle className="text-sm">Total Locations</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {totalLocations}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Locations</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {activeLocations}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive Locations</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {inactiveLocations}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Physical Locations</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {physicalLocations}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {locations.map((location) => (
          <Card className="shadow-none" key={location.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <CardTitle className="text-base">{location.name}</CardTitle>
                  <CardDescription>{location.description}</CardDescription>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge variant="secondary">{location.type}</Badge>
                  <Badge variant={location.is_active ? "default" : "secondary"}>
                    {location.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <div className="space-y-2 text-sm text-muted-foreground">
                {location.address && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    {location.address}
                  </div>
                )}
                {location.phone && (
                  <div className="flex items-center gap-2">
                    <PhoneCall className="h-4 w-4" />
                    {location.phone}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  {location.email}
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-between border-t">
              <div className="flex items-center gap-2">
                {location.phone && (
                  <Button variant="ghost" size="icon">
                    <PhoneCall className="h-4 w-4" />
                  </Button>
                )}
                <Button variant="ghost" size="icon">
                  <MessageCircle className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon">
                  <Mail className="h-4 w-4" />
                </Button>
                <Button size="sm">
                  {location.type === "Physical"
                    ? "View on Map"
                    : "Access Online"}
                </Button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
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
