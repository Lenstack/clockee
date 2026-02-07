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
import { createServerApi } from "@/lib/wrapper";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default async function MembersPage({
  params,
}: {
  params: { org: string };
}) {
  const api = await createServerApi("private");

  const [membersResponse, invitationsResponse] = await Promise.all([
    api.authentication.GetMembers("75be493e-57b6-4b5c-8885-6a6243f3a767"),
    api.authentication.GetInvitations("75be493e-57b6-4b5c-8885-6a6243f3a767"),
  ]);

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
              {membersResponse.members.length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {membersResponse.members.filter((m) => m.Id).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {membersResponse.members.filter((m) => !m.Id).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Admins</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {
                membersResponse.members.filter((m) => m.Role.includes("admin"))
                  .length
              }
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="invitations">Invitations</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>
        <TabsContent value="invitations" className="flex flex-col gap-4">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                Pending Invitations
                <Badge
                  variant="secondary"
                  className="ml-2 bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
                >
                  <BadgeCheck data-icon="inline-start" />
                  {invitationsResponse.invitations.length} Invitations
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage pending invitations to join your organization.
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {invitationsResponse.invitations.map((invitation, key) => (
              <Item variant="outline" key={key} className="bg-card">
                <ItemContent>
                  <ItemTitle>{invitation.Email}</ItemTitle>
                  <ItemDescription>{invitation.Role}</ItemDescription>
                  <ItemDescription>{invitation.Status}</ItemDescription>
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
        </TabsContent>
        <TabsContent value="members" className="flex flex-col gap-4">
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
                    {membersResponse.members.length} members
                  </Badge>
                </CardTitle>
                <CardDescription className="font-semibold">
                  Manage the members of your organization.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {membersResponse.members.map((member, key) => (
              <Item variant="outline" key={key} className="bg-card">
                <ItemContent>
                  <ItemTitle>{member.UserId}</ItemTitle>

                  <ItemDescription>{member.Role}</ItemDescription>
                  <ItemDescription>{member.CreatedAt}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button variant="outline" size="icon-sm">
                    <EllipsisVertical className="w-4 h-4" />
                  </Button>
                </ItemActions>
              </Item>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
