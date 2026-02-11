import { computed } from "nanostores";
import {
  $invitations,
  $members,
  $membersSearchQuery,
} from "@/stores/(members)/members.store";

export const $filteredMembers = computed(
  [$members, $membersSearchQuery],
  (members, query) => {
    if (!query.trim()) return members;

    const q = query.toLowerCase();

    return members.filter(
      (member) =>
        member.UserId?.toLowerCase().includes(q) ||
        member.Role?.toLowerCase().includes(q),
    );
  },
);

export const $totalMembers = computed($members, (members) => members.length);

export const $totalInvitations = computed(
  $invitations,
  (invitations) => invitations.length,
);

export const $activeMembers = computed(
  $members,
  (members) => members.filter((m) => m.Id).length,
);

export const $inactiveMembers = computed(
  $members,
  (members) => members.filter((m) => !m.Id).length,
);
