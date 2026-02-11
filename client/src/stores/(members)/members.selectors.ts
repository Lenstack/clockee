import { computed } from "nanostores";
import {
  $members,
  $membersSearchQuery,
} from "@/stores/(members)/members.store";

export const $filteredMembers = computed(
  [$members, $membersSearchQuery],
  (members, query) => {
    if (!query.trim()) return members;

    const q = query.toLowerCase();

    return members.filter((member) => member.Role?.toLowerCase().includes(q));
  },
);
