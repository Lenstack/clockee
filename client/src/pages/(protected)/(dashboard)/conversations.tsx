import { ConversationsContainer } from "@/containers/conversations/conversations";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { useEffect, useState } from "react";

export const ConversationsPage = () => {
  const [conversations, setConversations] = useState<entities.Conversation[]>(
    [],
  );

  const getConversations = async () => {
    try {
      const api = await createServerApi("private");
      const { conversations } = await api.messaging.GetConversations({
        page: 1,
        pageSize: 10,
      });

      setConversations(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
    }
  };

  useEffect(() => {
    getConversations();
  }, []);

  return (
    <div className="h-full flex flex-col md:flex-row">
      <ConversationsContainer conversations={conversations} />
    </div>
  );
};
