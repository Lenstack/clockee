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
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Search, Plus, MoreHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function MembersPage() {
  const members = [
    {
      id: "1",
      name: "John Doe",
      email: "john.doe@example.com",
      isActive: true,
      roles: ["admin", "editor"],
      joinedAt: "2023-01-01",
      lastActiveAt: "2024-02-01",
    },
    {
      id: "2",
      name: "Jane Smith",
      email: "jane.smith@example.com",
      isActive: false,
      roles: ["member"],
      joinedAt: "2023-02-01",
      lastActiveAt: "2023-12-01",
    },
    {
      id: "3",
      name: "Alice Johnson",
      email: "alice.johnson@example.com",
      isActive: true,
      roles: ["admin"],
      joinedAt: "2023-03-01",
      lastActiveAt: "2024-01-15",
    },
    {
      id: "4",
      name: "Bob Brown",
      email: "bob.brown@example.com",
      isActive: true,
      roles: ["member", "viewer"],
      joinedAt: "2023-04-01",
      lastActiveAt: "2024-02-02",
    },
  ];
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search members..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Invite Member
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Plus className="h-4 w-4" />
                  New Invitation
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
            <CardTitle className="text-sm">Total Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {members.length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {members.filter((m) => m.isActive).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {members.filter((m) => !m.isActive).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Admins</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {members.filter((m) => m.roles.includes("admin")).length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {members.map((member) => (
          <Card key={member.id} className="shadow-none">
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle className="text-base">{member.name}</CardTitle>
                <CardDescription>{member.email}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-start justify-between space-y-2"></div>
            </CardContent>
            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                {member.roles.slice(0, 2).map((role) => (
                  <Badge key={role} variant="outline" className="capitalize">
                    {role}
                  </Badge>
                ))}
                {member.roles.length > 2 && (
                  <Badge variant="outline" className="capitalize">
                    +{member.roles.length - 2} more
                  </Badge>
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
                  <DropdownMenuItem variant="destructive">
                    Remove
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
