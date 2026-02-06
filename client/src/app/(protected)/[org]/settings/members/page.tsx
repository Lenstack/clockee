import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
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
import {
  Search,
  Plus,
  ArrowUpRight,
  User,
  Trash,
  EllipsisVertical,
  BadgeCheck,
  Send,
} from "lucide-react";
import {
  Item,
  ItemContent,
  ItemTitle,
  ItemDescription,
  ItemActions,
} from "@/components/ui/item";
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

  const invitations = [
    {
      id: "5",
      email: "jane.doe@example.com",
      roles: ["admin"],
      status: "pending",
    },
    {
      id: "6",
      email: "john.smith@example.com",
      roles: ["member"],
      status: "pending",
    },
    {
      id: "7",
      email: "jane.doe@example.com",
      roles: ["member"],
      status: "pending",
    },
    {
      id: "8",
      email: "john.smith@example.com",
      roles: ["member"],
      status: "pending",
    },
    {
      id: "9",
      email: "jane.doe@example.com",
      roles: ["member"],
      status: "pending",
    },
    {
      id: "10",
      email: "john.smith@example.com",
      roles: ["member"],
      status: "pending",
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
      <div className="flex flex-col gap-4">
        <div>
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                Pending Invitations
                <Badge
                  variant="secondary"
                  className="ml-2 bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
                >
                  <BadgeCheck data-icon="inline-start" />
                  {invitations.length} Invitations
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage pending invitations to join your organization.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
          {invitations.map((invitation, key) => (
            <Item variant="outline" key={key} className="bg-card">
              <ItemContent>
                <ItemTitle>{invitation.email}</ItemTitle>
                <ItemDescription>{invitation.roles.join(", ")}</ItemDescription>
                <ItemDescription>{invitation.status}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button variant="outline" size="icon-sm">
                  <Send className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="icon-sm">
                  <Trash className="w-4 h-4" />
                </Button>
              </ItemActions>
            </Item>
          ))}
        </div>
        <div>
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                Organization Members
                <Badge
                  variant="secondary"
                  className="ml-2 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                >
                  <BadgeCheck data-icon="inline-start" />
                  {members.length} members
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage the members of your organization.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
          {members.map((member, key) => (
            <Item variant="outline" key={key} className="bg-card">
              <ItemContent>
                <ItemTitle>{member.name}</ItemTitle>
                <ItemDescription>{member.email}</ItemDescription>
                <ItemDescription>{member.roles.join(", ")}</ItemDescription>
                <ItemDescription>{member.joinedAt}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button variant="outline" size="icon-sm">
                  <EllipsisVertical className="w-4 h-4" />
                </Button>
              </ItemActions>
            </Item>
          ))}
        </div>
      </div>
    </div>
  );
}
