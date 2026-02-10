import { ConfirmDialog } from "@/components/confim-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MemberDropdown } from "@/containers/members/member-dropdown";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import {
  BadgeCheck,
  EllipsisVertical,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

export const MembersPage = () => {
  const [members, setMembers] = useState<entities.Member[]>([]);
  const [invitations, setInvitations] = useState<entities.Invitation[]>([]);

  const getMembersAndInvitations = async () => {
    const api = await createServerApi("private");

    const [membersResponse, invitationsResponse] = await Promise.all([
      api.authentication.GetMembers("75be493e-57b6-4b5c-8885-6a6243f3a767"),
      api.authentication.GetInvitations("75be493e-57b6-4b5c-8885-6a6243f3a767"),
    ]);

    setMembers(membersResponse.members);
    setInvitations(invitationsResponse.invitations);
  };

  const handleCancelInvitation = async (invitationId: string) => {
    const api = await createServerApi("private");
    await api.authentication.CancelInvitation(
      "75be493e-57b6-4b5c-8885-6a6243f3a767",
      invitationId,
    );
  };

  useEffect(() => {
    getMembersAndInvitations();
  }, []);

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
          <MemberDropdown />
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
            <CardTitle className="text-sm">Total Invitations</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {invitations.length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {members.filter((m) => m.Id).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {members.filter((m) => !m.Id).length}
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
                  {invitations.length} Invitations
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage pending invitations to join your organization.
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {invitations.map((invitation, key) => (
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
                  {invitation.Status === "pending" && (
                    <ConfirmDialog
                      title="Cancel Invitation?"
                      description="Are you sure you want to cancel this invitation?. This action cannot be undone."
                      trigger={
                        <Button variant="outline" size="icon-sm">
                          <X className="w-4 h-4" />
                        </Button>
                      }
                      icon={<Trash2 />}
                      destructive
                      onConfirm={() => handleCancelInvitation(invitation.Id)}
                    />
                  )}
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
};
