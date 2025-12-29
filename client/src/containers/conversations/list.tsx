"use client";

export const ConversationList = ({
  conversations,
}: {
  conversations: any[];
}) => {
  return (
    <div className="flex flex-col h-80 md:h-16">
      {conversations.map((conversation) => (
        <div
          key={conversation.id}
          onClick={() => console.log("Clicked")}
          className="p-4 border-b cursor-pointer hover:bg-muted/50"
        >
          {conversation.title}
        </div>
      ))}
    </div>
  );
};
