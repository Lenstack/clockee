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
import { Map, MoreHorizontal, Plus, Search } from "lucide-react";

export default async function LocationsPage() {
  const api = await createServerApi("private");
  const locationsRes = await api.scheduling.GetLocations({
    organization_id: "org-1",
  });

  const locations = [
    {
      id: "loc-1",
      organization_id: "org-1",

      name: "Main Office",
      description: "Primary physical location",

      type: "physical",
      address: "123 Business St, Mexico City",
      timezone: "America/Mexico_City",

      is_active: true,

      metadata: {},

      created_at: "2026-01-10T12:00:00Z",
      updated_at: "2026-01-10T12:00:00Z",
    },
    {
      id: "loc-2",
      organization_id: "org-1",

      name: "Zoom Meetings",
      description: "Virtual meetings via Zoom",

      type: "virtual",
      timezone: "America/Mexico_City",

      is_active: true,

      metadata: {},

      created_at: "2026-01-11T09:00:00Z",
      updated_at: "2026-01-11T09:00:00Z",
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
            <CardTitle className="text-sm">Total Locations</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {locations.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Physical</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {locations.filter((l) => l.type === "physical").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Virtual</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {locations.filter((l) => l.type === "virtual").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {locations.filter((l) => l.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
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
                  Timezone: {location.timezone}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {location.type}
                </Badge>

                <Badge variant="outline">
                  {location.is_active ? "Active" : "Inactive"}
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
                  <DropdownMenuItem>Manage resources</DropdownMenuItem>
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
