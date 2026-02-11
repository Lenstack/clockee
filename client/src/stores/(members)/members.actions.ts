import { createServerApi } from "@/lib/api";
import {
  $invitations,
  $members,
  $membersError,
  $membersLoading,
  $membersSearchQuery,
} from "@/stores/(members)/members.store";

const ORG_ID = "75be493e-57b6-4b5c-8885-6a6243f3a767";

export const getMembersAndInvitations = async () => {
  $membersLoading.set(true);
  $membersError.set(null);

  try {
    const api = await createServerApi("private");

    const [membersResponse, invitationsResponse] = await Promise.all([
      api.authentication.GetMembers(ORG_ID),
      api.authentication.GetInvitations(ORG_ID),
    ]);

    $members.set(membersResponse.members ?? []);
    $invitations.set(invitationsResponse.invitations ?? []);
  } catch (error) {
    $membersError.set("Failed to load members");
  } finally {
    $membersLoading.set(false);
  }
};

export const createMemberInvitation = async (email: string, role: string) => {
  try {
    const api = await createServerApi("private");
    const response = await api.authentication.CreateInvitation(ORG_ID, {
      email,
      role,
    });

    $invitations.set([...$invitations.get(), response.invitation]);
    return { code: response.code, message: response.message };
  } catch (error) {
    $membersError.set("Failed to create invitation");
  }
};

export const cancelMemberInvitation = async (invitationId: string) => {
  try {
    const api = await createServerApi("private");
    await api.authentication.CancelInvitation(ORG_ID, invitationId);

    $invitations.set(
      $invitations.get().filter((inv) => inv.Id !== invitationId),
    );
  } catch (error) {
    $membersError.set("Failed to cancel invitation");
  }
};

export const updateMemberRole = async (memberId: string, role: string) => {
  try {
    const api = await createServerApi("private");
    await api.authentication.UpdateMemberRole(ORG_ID, memberId, { role });

    $members.set(
      $members
        .get()
        .map((member) =>
          member.Id === memberId ? { ...member, Role: role } : member,
        ),
    );
  } catch (error) {
    $membersError.set("Failed to update member role");
  }
};

export const deleteMember = async (memberId: string) => {
  try {
    const api = await createServerApi("private");
    await api.authentication.DeleteMember(ORG_ID, memberId);

    $members.set($members.get().filter((member) => member.Id !== memberId));
  } catch (error) {
    $membersError.set("Failed to delete member");
  }
};

export const setMembersSearchQuery = (value: string) => {
  $membersSearchQuery.set(value);
};

export const clearMembersSearch = () => {
  $membersSearchQuery.set("");
};
