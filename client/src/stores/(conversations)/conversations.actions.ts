import { createServerApi } from "@/lib/api";
import {
  $conversations,
  $conversationSelected,
  $conversationsError,
  $conversationsLoading,
  $conversationsSearchQuery,
} from "@/stores/(conversations)/conversations.store";

const ORG_ID = "75be493e-57b6-4b5c-8885-6a6243f3a767";

export const getConversations = async () => {
  $conversationsLoading.set(true);
  $conversationsError.set(null);

  try {
    const api = await createServerApi("private");

    const conversationsResponse = await api.messaging.GetConversations(ORG_ID);

    $conversations.set(conversationsResponse.conversations ?? []);
  } catch (error) {
    $conversationsError.set("Failed to load conversations");
  } finally {
    $conversationsLoading.set(false);
  }
};

export const createConversation = async () => {
  try {
    await createServerApi("private");
  } catch (error) {
    $conversationsError.set("Failed to create conversation");
  } finally {
    $conversationsLoading.set(false);
  }
};

export const setConversationsSearchQuery = (value: string) => {
  $conversationsSearchQuery.set(value);
};

export const clearConversationsSearch = () => {
  $conversationsSearchQuery.set("");
};

export const selectConversation = (conversationId: string) => {
  const conversations = $conversations.get();
  const found = conversations.find((c) => c.Id === conversationId) ?? null;

  $conversationSelected.set(found);
};

export const clearSelectedConversation = () => {
  $conversationSelected.set(null);
};
