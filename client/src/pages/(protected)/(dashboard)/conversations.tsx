import { ConversationsContainer } from "@/containers/conversations/conversations";
import { getConversations } from "@/stores/(conversations)/conversations.actions";
import { $filteredConversations } from "@/stores/(conversations)/conversations.selectors";
import { useStore } from "@nanostores/react";
import { useEffect } from "react";

export const ConversationsPage = () => {
  const conversations = useStore($filteredConversations);
  useEffect(() => {
    getConversations();
  }, []);

  return (
    <div className="h-full flex flex-col md:flex-row">
      <ConversationsContainer conversations={conversations} />
    </div>
  );
};
