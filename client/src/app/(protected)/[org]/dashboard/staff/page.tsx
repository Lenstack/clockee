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
import { Contact, MoreHorizontal, Plus, Search, UserCheck } from "lucide-react";

export default async function StaffPage() {
  const api = await createServerApi("private");
  const staffsRes = await api.scheduling.GetStaffs({
    organization_id: "org-1",
  });

  const staff = [
    {
      id: "st-1",
      organization_id: "org-1",
      user_id: "u-1",

      first_name: "Carlos",
      last_name: "Ramírez",

      email: "carlos@example.com",
      phone: "+52 55 9876 1234",

      role: "provider",
      timezone: "America/Mexico_City",

      is_active: true,

      metadata: {},

      created_at: "2026-01-10T12:00:00Z",
      updated_at: "2026-01-10T12:00:00Z",
    },
    {
      id: "st-2",
      organization_id: "org-1",
      user_id: "u-2",

      first_name: "Lucía",
      last_name: "Gómez",

      email: "lucia@example.com",

      role: "assistant",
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
          <InputGroupInput placeholder="Search staff member..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Add Staff
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Contact className="h-4 w-4" />
                  Temporal
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <UserCheck className="h-4 w-4" />
                  Member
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
            <CardTitle className="text-sm">Total Staff</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {staff.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {staff.filter((s) => s.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Providers</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {staff.filter((s) => s.role === "provider").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Admins</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {staff.filter((s) => s.role === "admin").length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {staff.map((member) => (
          <Card key={member.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">
                  {member.first_name} {member.last_name}
                </CardTitle>

                <CardDescription>
                  {member.email ?? "No email provided"}
                </CardDescription>

                <div className="text-xs text-muted-foreground">
                  Role: {member.role ?? "unspecified"}
                </div>

                <div className="text-xs text-muted-foreground">
                  Timezone: {member.timezone}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <Badge variant="secondary" className="capitalize">
                {member.is_active ? "Active" : "Inactive"}
              </Badge>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>View profile</DropdownMenuItem>
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>Availability</DropdownMenuItem>
                  <DropdownMenuItem>Assigned services</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    Deactivate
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
