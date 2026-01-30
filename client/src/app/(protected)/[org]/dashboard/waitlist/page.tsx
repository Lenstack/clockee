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
  Bell,
  ListCheck,
  MoreHorizontal,
  Plus,
  Search,
  Users,
} from "lucide-react";

export default async function WaitlistPage() {
  const api = await createServerApi("private");
  const WaitlistRes = await api.scheduling.GetWaitlistEntries("org-1", {});

  const waitlists = [
    {
      id: "wl-1",
      name: "Haircut – Main Branch",
      service_name: "Haircut",
      location_name: "Downtown Office",

      total_customers: 12,
      notified_customers: 5,

      is_active: true,
      auto_fill: true,

      created_at: "2026-01-10T09:00:00Z",
    },
    {
      id: "wl-2",
      name: "Massage Therapy",
      service_name: "Massage Therapy",
      location_name: "Wellness Center",

      total_customers: 8,
      notified_customers: 8,

      is_active: true,
      auto_fill: false,

      created_at: "2026-01-11T11:30:00Z",
    },
    {
      id: "wl-3",
      name: "Consultation – Online",
      service_name: "Consultation",
      location_name: "Virtual",

      total_customers: 3,
      notified_customers: 0,

      is_active: false,
      auto_fill: false,

      created_at: "2026-01-12T15:45:00Z",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search waitlist..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create waitlist
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <ListCheck className="h-4 w-4" />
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
            <CardTitle className="text-sm">Total Waitlists</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {waitlists.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {waitlists.filter((w) => w.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Auto-fill</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {waitlists.filter((w) => w.auto_fill).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Customers Waiting</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {waitlists.reduce((acc, w) => acc + w.total_customers, 0)}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {waitlists.map((waitlist) => (
          <Card key={waitlist.id} className={"shadow-none"}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle className="text-base">{waitlist.name}</CardTitle>

                <CardDescription>
                  {waitlist.service_name} · {waitlist.location_name}
                </CardDescription>

                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  {waitlist.total_customers} waiting
                </div>

                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Bell className="h-3 w-3" />
                  {waitlist.notified_customers} notified
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {waitlist.auto_fill ? "Auto-fill on" : "Manual"}
                </Badge>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>View customers</DropdownMenuItem>
                  <DropdownMenuItem>Notify now</DropdownMenuItem>
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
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
