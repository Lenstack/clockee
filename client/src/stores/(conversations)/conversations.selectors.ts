import { computed } from "nanostores";
import {
  $conversations,
  $conversationSelected,
  $conversationsSearchQuery,
} from "@/stores/(conversations)/conversations.store";

export const $filteredConversations = computed(
  [$conversations, $conversationsSearchQuery],
  (conversations, query) => {
    if (!query.trim()) return conversations;

    const q = query.toLowerCase();

    return conversations.filter(
      (conversation) =>
        conversation.Channel?.toLowerCase().includes(q) ||
        conversation.ExternalId?.toLowerCase().includes(q) ||
        conversation.Status?.toLowerCase().includes(q),
    );
  },
);

export const $selectedConversation = computed(
  [$conversations, $conversationSelected],
  (conversations, selected) => {
    if (!selected) return null;

    return conversations.find((c) => c.Id === selected.Id) ?? null;
  },
);
