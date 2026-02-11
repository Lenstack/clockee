import { computed } from "nanostores";
import {
  $invitations,
  $invitationsSearchQuery,
} from "@/stores/(invitations)/invitations.store";

export const $filteredInvitations = computed(
  [$invitations, $invitationsSearchQuery],
  (invitations, query) => {
    if (!query.trim()) return invitations;

    const q = query.toLowerCase();

    return invitations.filter(
      (invitation) =>
        invitation.Id?.toLowerCase().includes(q) ||
        invitation.Role?.toLowerCase().includes(q),
    );
  },
);

export const $totalInvitations = computed(
  $invitations,
  (invitations) => invitations.length,
);

export const $activeInvitations = computed(
  $invitations,
  (invitations) => invitations.filter((i) => i.Id).length,
);

export const $pendingInvitations = computed(
  $invitations,
  (invitations) => invitations.filter((i) => !i.Id).length,
);
