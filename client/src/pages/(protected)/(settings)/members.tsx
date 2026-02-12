import { ConfirmDialog } from "@/components/confim-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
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
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MemberDropdown } from "@/containers/members/member-dropdown";
import {
  cancelInvitation,
  getInvitations,
  setInvitationsSearchQuery,
} from "@/stores/(invitations)/invitations.actions";
import {
  $filteredInvitations,
  $totalInvitations,
} from "@/stores/(invitations)/invitations.selectors";
import {
  $invitationsError,
  $invitationsLoading,
  $invitationsSearchQuery,
} from "@/stores/(invitations)/invitations.store";
import {
  getMembers,
  setMembersSearchQuery,
} from "@/stores/(members)/members.actions";
import {
  $activeMembers,
  $filteredMembers,
  $inactiveMembers,
  $totalMembers,
} from "@/stores/(members)/members.selectors";
import {
  $membersError,
  $membersLoading,
  $membersSearchQuery,
} from "@/stores/(members)/members.store";
import { useStore } from "@nanostores/react";
import {
  BadgeCheck,
  CircleAlert,
  EllipsisVertical,
  Search,
  Send,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useEffect } from "react";

export const MembersPage = () => {
  const members = useStore($filteredMembers);
  const invitations = useStore($filteredInvitations);

  const totalMembers = useStore($totalMembers);
  const activeMembers = useStore($activeMembers);
  const inactiveMembers = useStore($inactiveMembers);

  const totalInvitations = useStore($totalInvitations);

  const membersSearchQuery = useStore($membersSearchQuery);
  const invitationsSearchQuery = useStore($invitationsSearchQuery);

  const membersLoading = useStore($membersLoading);
  const membersError = useStore($membersError);

  const invitationsLoading = useStore($invitationsLoading);
  const invitationsError = useStore($invitationsError);

  useEffect(() => {
    getMembers();
    getInvitations();
  }, []);

  let invitationsContent;
  if (invitationsLoading) {
    invitationsContent = Array.from({ length: 4 }).map((_, i) => (
      <Item
        variant="outline"
        className="bg-card animate-pulse"
        key={`inv-skel-${i}`}
      >
        <ItemContent>
          <div className="h-4 w-32 bg-muted rounded mb-2" />
          <div className="h-3 w-24 bg-muted rounded mb-1.5" />
          <div className="h-3 w-28 bg-muted rounded" />
        </ItemContent>
        <ItemActions>
          <div className="h-8 w-8 bg-muted rounded-md" />
        </ItemActions>
      </Item>
    ));
  } else if (invitationsError) {
    invitationsContent = (
      <Item variant="outline" className="bg-card">
        <ItemMedia variant="icon">
          <CircleAlert className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Error loading invitations</ItemTitle>
          <ItemDescription>Please try again later.</ItemDescription>
        </ItemContent>
      </Item>
    );
  } else if (!invitations || invitations.length === 0) {
    invitationsContent = (
      <Item variant="outline" className="bg-card">
        <ItemMedia variant="icon">
          <Send className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>No invitations</ItemTitle>
          <ItemDescription>
            You currently have no pending invitations.
          </ItemDescription>
        </ItemContent>
      </Item>
    );
  } else {
    invitationsContent = invitations.map((invitation) => (
      <Item variant="outline" key={invitation.Id} className="bg-card">
        <ItemContent>
          <ItemTitle>{invitation.Email}</ItemTitle>
          <ItemDescription>{invitation.Role}</ItemDescription>
          <ItemDescription className="capitalize">
            {invitation.Status}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Resend invitation"
          >
            <Send className="w-4 h-4" />
          </Button>

          {invitation.Status === "pending" && (
            <ConfirmDialog
              title="Cancel Invitation?"
              description="Are you sure you want to cancel this invitation? This action cannot be undone."
              trigger={
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Cancel invitation"
                >
                  <X className="w-4 h-4" />
                </Button>
              }
              icon={<Trash2 />}
              destructive
              onConfirm={() => cancelInvitation(invitation.Id)}
            />
          )}
        </ItemActions>
      </Item>
    ));
  }

  let membersContent;
  if (membersLoading) {
    membersContent = Array.from({ length: 4 }).map((_, i) => (
      <Item
        variant="outline"
        className="bg-card animate-pulse"
        key={`mem-skel-${i}`}
      >
        <ItemContent>
          <div className="h-4 w-32 bg-muted rounded mb-2" />
          <div className="h-3 w-24 bg-muted rounded mb-1.5" />
          <div className="h-3 w-28 bg-muted rounded" />
        </ItemContent>
        <ItemActions>
          <div className="h-8 w-8 bg-muted rounded-md" />
        </ItemActions>
      </Item>
    ));
  } else if (membersError) {
    membersContent = (
      <Item variant="outline" className="bg-card">
        <ItemMedia variant="icon">
          <CircleAlert className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Error loading members</ItemTitle>
          <ItemDescription>Please try again later.</ItemDescription>
        </ItemContent>
      </Item>
    );
  } else if (!members || members.length === 0) {
    membersContent = (
      <Item variant="outline" className="bg-card">
        <ItemMedia variant="icon">
          <User className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>No members</ItemTitle>
          <ItemDescription>You currently have no members.</ItemDescription>
        </ItemContent>
      </Item>
    );
  } else {
    membersContent = members.map((member) => (
      <Item variant="outline" key={member.Id} className="bg-card">
        <ItemContent>
          <ItemTitle>
            {member.UserId}
            <Badge
              variant={member.Role === "owner" ? "outline" : "secondary"}
              className="ml-2 capitalize"
            >
              {member.Role}
            </Badge>
          </ItemTitle>
          <ItemDescription>
            {member.Permissions?.toString() || "No permissions"}
          </ItemDescription>
          <ItemDescription>{member.CreatedAt}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button variant="outline" size="icon-sm" aria-label="Member actions">
            <EllipsisVertical className="w-4 h-4" />
          </Button>
        </ItemActions>
      </Item>
    ));
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-end items-center gap-4">
        <ButtonGroup>
          <MemberDropdown />
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {totalMembers}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Invitations</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {totalInvitations}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {activeMembers}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {inactiveMembers}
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
                Invitations
                <Badge
                  variant="secondary"
                  className="ml-2 bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
                >
                  <BadgeCheck data-icon="inline-start" />
                  {totalInvitations}
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage pending invitations to join your organization.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex justify-between items-center gap-4">
              <InputGroup>
                <InputGroupInput
                  placeholder="Search invitations..."
                  onChange={(e) => setInvitationsSearchQuery(e.target.value)}
                  value={invitationsSearchQuery}
                />
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
              </InputGroup>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {invitationsContent}
          </div>
        </TabsContent>

        <TabsContent value="members" className="flex flex-col gap-4">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                Organization Members
                <Badge
                  variant="secondary"
                  className="ml-2 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                >
                  <BadgeCheck data-icon="inline-start" />
                  {totalMembers} members
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage the members of your organization.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex justify-between items-center gap-4">
              <InputGroup>
                <InputGroupInput
                  placeholder="Search members..."
                  onChange={(e) => setMembersSearchQuery(e.target.value)}
                  value={membersSearchQuery}
                />
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
              </InputGroup>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {membersContent}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
