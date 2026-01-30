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
  CloudDownload,
  CloudUpload,
  Contact,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";

export default async function ContactsPage() {
  const api = await createServerApi("private");
  const customersRes = await api.scheduling.GetCustomers({
    organization_id: "org-1",
  });

  const contacts = [
    {
      id: "c-1",
      organization_id: "org-1",

      first_name: "Juan",
      last_name: "Pérez",

      email: "juan@example.com",
      phone: "+52 55 1234 5678",

      timezone: "America/Mexico_City",

      is_active: true,

      metadata: {},

      created_at: "2026-01-10T12:00:00Z",
      updated_at: "2026-01-10T12:00:00Z",
    },
    {
      id: "c-2",
      organization_id: "org-1",

      first_name: "Ana",
      last_name: "López",

      email: "ana@example.com",

      timezone: "America/Mexico_City",

      is_active: true,

      metadata: {},

      created_at: "2026-01-12T09:00:00Z",
      updated_at: "2026-01-12T09:00:00Z",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search contact..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create contact
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Contact className="h-4 w-4" />
                  New
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CloudUpload className="h-4 w-4" />
                  Import
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CloudDownload className="h-4 w-4" />
                  Export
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
            <CardTitle className="text-sm">Total Contacts</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.filter((c) => c.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">With Email</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.filter((c) => c.email).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">With Phone</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.filter((c) => c.phone).length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {contacts.map((contact) => (
          <Card key={contact.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">
                  {contact.first_name} {contact.last_name}
                </CardTitle>

                <CardDescription>
                  {contact.email ?? "No email provided"}
                </CardDescription>

                <div className="text-xs text-muted-foreground">
                  Phone: {contact.phone ?? "—"}
                </div>

                {contact.timezone && (
                  <div className="text-xs text-muted-foreground">
                    Timezone: {contact.timezone}
                  </div>
                )}
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <Badge variant="secondary">
                {contact.is_active ? "Active" : "Inactive"}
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
                  <DropdownMenuItem>View appointments</DropdownMenuItem>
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
