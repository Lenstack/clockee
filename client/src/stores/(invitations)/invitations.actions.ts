import { createServerApi } from "@/lib/api";
import {
  $invitations,
  $invitationsError,
  $invitationsLoading,
  $invitationsSearchQuery,
} from "@/stores/(invitations)/invitations.store";

const ORG_ID = "75be493e-57b6-4b5c-8885-6a6243f3a767";

export const getInvitations = async () => {
  $invitationsLoading.set(true);
  $invitationsError.set(null);

  try {
    const api = await createServerApi("private");

    const invitationsResponse = await api.authentication.GetInvitations(ORG_ID);

    $invitations.set(invitationsResponse.invitations ?? []);
  } catch (error) {
    $invitationsError.set("Failed to load invitations");
  } finally {
    $invitationsLoading.set(false);
  }
};

export const createInvitation = async (email: string, role: string) => {
  try {
    const api = await createServerApi("private");
    const response = await api.authentication.CreateInvitation(ORG_ID, {
      email,
      role,
    });

    $invitations.set([...$invitations.get(), response.invitation]);
    return { code: response.code, message: response.message };
  } catch (error) {
    $invitationsError.set("Failed to create invitation");
  }
};

export const cancelInvitation = async (invitationId: string) => {
  try {
    const api = await createServerApi("private");
    await api.authentication.CancelInvitation(ORG_ID, invitationId);

    $invitations.set(
      $invitations.get().filter((inv) => inv.Id !== invitationId),
    );
  } catch (error) {
    $invitationsError.set("Failed to cancel invitation");
  }
};

export const setInvitationsSearchQuery = (value: string) => {
  $invitationsSearchQuery.set(value);
};

export const clearInvitationsSearch = () => {
  $invitationsSearchQuery.set("");
};
