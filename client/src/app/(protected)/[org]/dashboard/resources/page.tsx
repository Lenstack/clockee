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
import { Axe, MoreHorizontal, Plus, Search } from "lucide-react";

export default async function ResourcesPage() {
  const api = await createServerApi("private");
  const resourcesRes = await api.scheduling.GetResources({
    organization_id: "org-1",
  });

  const resources = [
    {
      id: "res-1",
      organization_id: "org-1",

      name: "Consultation Room A",
      description: "Private room for in-person consultations",

      type: "room",
      quantity: 1,

      is_active: true,
      location_id: "loc-1",

      metadata: {},

      created_at: "2026-01-10T12:00:00Z",
      updated_at: "2026-01-10T12:00:00Z",
    },
    {
      id: "res-2",
      organization_id: "org-1",

      name: "Therapy Bed",
      description: "Massage / therapy bed",

      type: "equipment",
      quantity: 3,

      is_active: true,
      location_id: "loc-1",

      metadata: {},

      created_at: "2026-01-11T09:00:00Z",
      updated_at: "2026-01-11T09:00:00Z",
    },
    {
      id: "res-3",
      organization_id: "org-1",

      name: "Zoom License",
      description: "Virtual meeting license",

      type: "license",
      quantity: 10,

      is_active: true,

      metadata: {},

      created_at: "2026-01-12T08:00:00Z",
      updated_at: "2026-01-12T08:00:00Z",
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
            <CardTitle className="text-sm">Total Resources</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {resources.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {resources.filter((r) => r.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Rooms</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {resources.filter((r) => r.type === "room").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Capacity</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {resources.reduce((acc, r) => acc + r.quantity, 0)}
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

                <CardDescription>{resource.description}</CardDescription>

                <div className="text-xs text-muted-foreground">
                  Type: {resource.type ?? "unspecified"}
                </div>

                <div className="text-xs text-muted-foreground">
                  Capacity: {resource.quantity}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {resource.is_active ? "Active" : "Inactive"}
                </Badge>

                {resource.location_id && (
                  <Badge variant="outline">Location</Badge>
                )}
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
