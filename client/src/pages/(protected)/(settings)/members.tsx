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
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MemberDropdown } from "@/containers/members/member-dropdown";
import { useSession } from "@/contexts/session-context";
import type { entities } from "@/generated/client";
import {
  useCancelInvitation,
  useGetInvitations,
  useResendInvitation,
} from "@/hooks/use-invitations";
import { useGetMembers } from "@/hooks/use-members";
import { useTabParam } from "@/hooks/use-tab-param";
import {
  CircleAlert,
  EllipsisVertical,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";

export const MembersPage = () => {
  const { tabValue, onTabValueChange } = useTabParam({ defaultTab: "members" });
  const { currentOrganizationId } = useSession();
  if (!currentOrganizationId) return null;

  const {
    data: resMembers,
    isLoading: isLoadingMembers,
    error: errorMembers,
  } = useGetMembers({
    organizationId: currentOrganizationId,
    limit: 20,
    page: 1,
  });

  const {
    data: resInvitations,
    isLoading: isLoadingInvitations,
    error: errorInvitations,
  } = useGetInvitations({
    organizationId: currentOrganizationId,
    limit: 20,
    page: 1,
  });

  const { mutateAsync: mutateAsyncCancelInvitation } = useCancelInvitation(
    currentOrganizationId,
  );
  const { mutateAsync: mutateAsyncResendInvitation } = useResendInvitation(
    currentOrganizationId,
  );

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
        <ConfirmDialog
          title="Resend Invitation?"
          description="Are you sure you want to resend this invitation?"
          trigger={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Resend invitation"
            >
              <Send className="w-4 h-4" />
            </Button>
          }
          icon={<Send />}
          onConfirm={async () =>
            await mutateAsyncResendInvitation({ invitationId: invitation.Id })
          }
        />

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
              await mutateAsyncCancelInvitation({ invitationId: invitation.Id })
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
      <Tabs value={tabValue} onValueChange={onTabValueChange}>
        <TabsList>
          <TabsTrigger value="members">
            <Users className="w-4 h-4" />
            Members
          </TabsTrigger>
          <TabsTrigger value="invitations">
            <Send className="w-4 h-4" />
            Invitations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="invitations" className="flex flex-col gap-4">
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

          <div className="flex justify-between items-center gap-2">
            <InputGroup>
              <InputGroupInput placeholder="Search invitations..." />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <div className="flex justify-end items-center gap-4">
              <ButtonGroup>
                <MemberDropdown />
              </ButtonGroup>
            </div>
          </div>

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
          <div className="flex justify-between items-center gap-2">
            <InputGroup>
              <InputGroupInput placeholder="Search members..." />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <div className="flex justify-end items-center gap-4">
              <ButtonGroup>
                <MemberDropdown />
              </ButtonGroup>
            </div>
          </div>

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
