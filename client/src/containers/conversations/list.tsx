"use client";

export const ConversationList = ({
  conversations,
  onSelectConversation,
  conversationSelected,
}: {
  conversations: any[];
  conversationSelected: string;
  onSelectConversation: (conversationId: string) => void;
}) => {
  return (
    <div className="flex flex-col md:h-16">
      {conversations.map((conversation) => (
        <div
          key={conversation.id}
          onClick={() => onSelectConversation(conversation.id)}
          className={`border-b p-4 cursor-pointer hover:bg-muted/50 ${conversation.id === conversationSelected ? "bg-muted/50" : ""}`}
        >
          {conversation.title}
        </div>
      ))}
    </div>
  );
};
