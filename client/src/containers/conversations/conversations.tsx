"use client";

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ConversationChat } from "@/containers/conversations/chat";
import { ConversationList } from "@/containers/conversations/list";
import { MessageCircle, Plus, Search } from "lucide-react";
import { useState } from "react";

export const ConversationsContainer = ({
  conversations,
}: {
  conversations: any[];
}) => {
  const [conversationSelected, setConversationSelected] = useState("");

  const onSelectConversation = (conversationId: string) => {
    setConversationSelected(conversationId);
  };

  return (
    <>
      {/* Left panel — 20% on md+ */}
      <div className="border-b md:border-b-0 md:border-r bg-background/50 md:basis-1/5 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b">
          <ButtonGroup className="w-full">
            <Input placeholder="Search Conversations..." />
            <Button variant="outline" aria-label="Search">
              <Search className="w-4 h-4" />
            </Button>
            <Button variant="outline" aria-label="Create Conversation">
              <Plus className="w-4 h-4" />
            </Button>
          </ButtonGroup>
        </div>

        {/* Scrollable list */}
        <ScrollArea className="flex-1">
          <ConversationList
            conversations={conversations}
            conversationSelected={conversationSelected}
            onSelectConversation={onSelectConversation}
          />
        </ScrollArea>
      </div>

      {/* Right panel — 80% on md+ */}
      <div className="hidden md:flex py-32 p-4 md:basis-4/5 justify-center items-center">
        {conversationSelected ? (
          <ConversationChat messages={[]} />
        ) : (
          <div className="h-full flex items-center justify-center">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageCircle />
                </EmptyMedia>
                <EmptyTitle>No conversation selected</EmptyTitle>
                <EmptyDescription>
                  Select a conversation to start chatting.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" size="sm">
                  <Plus className="w-4 h-4" />
                  Create Conversation
                </Button>
              </EmptyContent>
            </Empty>
          </div>
        )}
      </div>
    </>
  );
};
