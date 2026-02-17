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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MemberDropdown } from "@/containers/members/member-dropdown";
import type { entities } from "@/generated/client";
import {
  useCancelInvitation,
  useGetInvitations,
} from "@/hooks/use-invitations";
import { useGetMembers } from "@/hooks/use-members";
import {
  BadgeCheck,
  CircleAlert,
  EllipsisVertical,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";

export const MembersPage = () => {
  const {
    data: resMembers,
    isLoading: isLoadingMembers,
    error: errorMembers,
  } = useGetMembers({ limit: 20, page: 1 });

  const {
    data: resInvitations,
    isLoading: isLoadingInvitations,
    error: errorInvitations,
  } = useGetInvitations({ limit: 20, page: 1 });

  const { mutateAsync } = useCancelInvitation();

  const renderMemberItem = (member: entities.Member) => (
    <Item variant="outline" className="bg-card">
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
  );

  const renderInvitationItem = (invitation: entities.Invitation) => (
    <Item variant="outline" className="bg-card">
      <ItemContent>
        <ItemTitle>{invitation.Email}</ItemTitle>
        <ItemDescription>{invitation.Role}</ItemDescription>
        <ItemDescription className="capitalize">
          {invitation.Status}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button variant="outline" size="icon-sm" aria-label="Resend invitation">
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
            onConfirm={async () =>
              await mutateAsync({ invitationId: invitation.Id })
            }
          />
        )}
      </ItemActions>
    </Item>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  const renderEmpty = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No items</ItemTitle>
        <ItemDescription>You currently have no items.</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading items</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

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
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Invitations</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive Members</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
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
                  <BadgeCheck data-icon="inline-start" />0
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage pending invitations to join your organization.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex justify-between items-center gap-4">
              <InputGroup>
                <InputGroupInput placeholder="Search invitations..." />
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
              </InputGroup>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {isLoadingInvitations
              ? renderSkeleton()
              : errorInvitations
                ? renderError()
                : resInvitations?.invitations.length === 0
                  ? renderEmpty()
                  : resInvitations?.invitations?.map((invitation) =>
                      renderInvitationItem(invitation),
                    )}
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
                  members
                </Badge>
              </CardTitle>
              <CardDescription className="font-semibold">
                Manage the members of your organization.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex justify-between items-center gap-4">
              <InputGroup>
                <InputGroupInput placeholder="Search members..." />
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
              </InputGroup>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {isLoadingMembers
              ? renderSkeleton()
              : errorMembers
                ? renderError()
                : resMembers?.members.length === 0
                  ? renderEmpty()
                  : resMembers?.members?.map((member) =>
                      renderMemberItem(member),
                    )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
