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
import { ConversationList } from "@/containers/conversations/list";
import { MessageCircle, Plus, Search } from "lucide-react";
import { useState } from "react";

export const Conversations = () => {
  const [conversationSelected, setConversationSelected] = useState(null);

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
            conversations={[
              {
                id: "1",
                title: "Conversation 1",
                lastMessage: "Hello",
                lastMessageAt: new Date(),
                participants: [
                  {
                    id: "1",
                    name: "John Doe",
                    email: "john.doe@example.com",
                    avatarUrl: "https://example.com/avatar.jpg",
                  },
                ],
              },
              {
                id: "2",
                title: "Conversation 2",
                lastMessage: "Hi",
                lastMessageAt: new Date(),
                participants: [
                  {
                    id: "2",
                    name: "Jane Doe",
                    email: "jane.doe@example.com",
                    avatarUrl: "https://example.com/avatar.jpg",
                  },
                ],
              },
            ]}
          />
        </ScrollArea>
      </div>

      {/* Right panel — 80% on md+ */}
      <div className="py-32 p-4 md:basis-4/5 flex justify-center items-center">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MessageCircle />
            </EmptyMedia>
            <EmptyTitle>No conversation selected</EmptyTitle>
            <EmptyDescription>
              Select a conversation to view its details.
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
    </>
  );
};
