import { createServerApi } from "@/lib/api";
import {
  $members,
  $membersError,
  $membersLoading,
  $membersSearchQuery,
} from "@/stores/(members)/members.store";

const ORG_ID = "75be493e-57b6-4b5c-8885-6a6243f3a767";

export const getMembers = async () => {
  $membersLoading.set(true);
  $membersError.set(null);

  try {
    const api = await createServerApi("private");

    const membersResponse = await api.authentication.GetMembers(ORG_ID);

    $members.set(membersResponse.members ?? []);
  } catch (error) {
    $membersError.set("Failed to load members");
  } finally {
    $membersLoading.set(false);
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
