/**
 * Members Page - Placeholder
 * 
 * TODO: This page requires backend API endpoints that don't exist yet:
 * - GetMembers
 * - InviteMember
 * - UpdateMemberRole
 * - RemoveMember
 * - ResendInvitation
 * - CancelInvitation
 * 
 * Uncomment the full implementation once the backend API is ready.
 */

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, UserPlus, Mail } from "lucide-react";
import { useTabParam } from "@/hooks/use-tab-param";

export const MembersPage = () => {
  const { tabValue, onTabValueChange } = useTabParam({ defaultTab: "members" });

  return (
    <div className="p-4">
      <Tabs value={tabValue} onValueChange={onTabValueChange}>
        <div className="flex items-center justify-between mb-4">
          <TabsList>
            <TabsTrigger value="members">Members</TabsTrigger>
            <TabsTrigger value="invitations">Invitations</TabsTrigger>
          </TabsList>
          <Button disabled>
            <UserPlus className="w-4 h-4 mr-2" />
            Invite Member
          </Button>
        </div>

        <TabsContent value="members">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Organization Members
              </CardTitle>
              <CardDescription>
                Manage your organization's members and their roles
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">
                  Members Coming Soon
                </h3>
                <p className="max-w-md mx-auto">
                  The members feature requires backend API endpoints that are
                  currently under development. Please check back later.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invitations">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5" />
                Pending Invitations
              </CardTitle>
              <CardDescription>
                Track and manage pending member invitations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Mail className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">
                  Invitations Coming Soon
                </h3>
                <p className="max-w-md mx-auto">
                  Invitation management requires backend API endpoints that are
                  currently under development.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
