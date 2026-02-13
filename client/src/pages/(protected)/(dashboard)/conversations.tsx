import { CustomSheet } from "@/components/custom-sheet";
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
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SheetClose } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ConversationChat } from "@/containers/conversations/chat";
import { CreateConversationForm } from "@/forms/(conversations)/create";
import {
  clearSelectedConversation,
  getConversations,
  selectConversation,
  setConversationsSearchQuery,
} from "@/stores/(conversations)/conversations.actions";
import {
  $filteredConversations,
  $selectedConversation,
} from "@/stores/(conversations)/conversations.selectors";
import {
  $conversationSelected,
  $conversationsError,
  $conversationsLoading,
  $conversationsSearchQuery,
} from "@/stores/(conversations)/conversations.store";

import { useStore } from "@nanostores/react";
import { CircleAlert, MessageCircle, Plus } from "lucide-react";
import { useEffect } from "react";

export const ConversationsPage = () => {
  const conversations = useStore($filteredConversations);
  const selectedConversation = useStore($selectedConversation);

  const conversationsLoading = useStore($conversationsLoading);
  const conversationsError = useStore($conversationsError);

  const conversationsSearchQuery = useStore($conversationsSearchQuery);

  useEffect(() => {
    getConversations();
  }, []);

  let conversationListContent;
  if (conversationsLoading) {
    conversationListContent = Array.from({ length: 12 }).map((_, i) => (
      <Item variant="outline" key={`conv-skel-${i}`}>
        <ItemContent className="grid gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-20" />
        </ItemContent>
        <ItemActions>
          <Skeleton className="size-10 shrink-0 rounded-full" />
        </ItemActions>
      </Item>
    ));
  } else if (conversationsError) {
    conversationListContent = (
      <Item variant="outline" className="border-none">
        <ItemMedia variant="icon">
          <CircleAlert className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Error loading conversations</ItemTitle>
          <ItemDescription>Please try again later.</ItemDescription>
        </ItemContent>
      </Item>
    );
  } else if (!conversations || conversations.length === 0) {
    conversationListContent = (
      <Item variant="outline" className="border-none">
        <ItemMedia variant="icon">
          <MessageCircle className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>No conversations</ItemTitle>
          <ItemDescription>
            You currently have no conversations.
          </ItemDescription>
        </ItemContent>
      </Item>
    );
  } else {
    conversationListContent = conversations.map((conversation, key) => (
      <Item
        variant="outline"
        className={`border-none rounded-none p-4 cursor-pointer hover:bg-muted ${conversation.Id === selectedConversation?.Id ? "bg-muted" : ""}`}
        key={key}
        onClick={() => selectConversation(conversation.Id)}
      >
        <ItemMedia variant="icon">
          <MessageCircle className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{conversation.Id}</ItemTitle>
          <ItemDescription>{conversation.ExternalId}</ItemDescription>
        </ItemContent>
      </Item>
    ));
  }

  return (
    <div className="h-full flex flex-col md:flex-row">
      <div className="border-b md:border-b-0 md:border-r md:basis-1/5 flex flex-col">
        <div className="p-4 border-b">
          <ButtonGroup className="w-full">
            <ButtonGroup className="w-full">
              <InputGroup>
                <InputGroupInput
                  placeholder="Search Conversations..."
                  onChange={(e) => setConversationsSearchQuery(e.target.value)}
                  value={conversationsSearchQuery}
                />
              </InputGroup>
            </ButtonGroup>
            <ButtonGroup>
              <CustomSheet
                title="Create a conversation"
                description="Create a conversation with a contact"
                trigger={
                  <Button variant="outline" size="icon">
                    <Plus className="w-4 h-4" />
                  </Button>
                }
                footer={
                  <div className="flex flex-col gap-2">
                    <SheetClose asChild>
                      <Button variant="outline">Close</Button>
                    </SheetClose>
                  </div>
                }
              >
                <CreateConversationForm />
              </CustomSheet>
            </ButtonGroup>
          </ButtonGroup>
        </div>

        <ScrollArea className="flex-1">{conversationListContent}</ScrollArea>
      </div>
      <div className="hidden md:flex md:basis-4/5 justify-center items-center">
        {selectedConversation ? (
          <ConversationChat
            conversation={$conversationSelected.get() || null}
            unSelectConversation={() => clearSelectedConversation()}
          />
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
                <CustomSheet
                  title="Create a conversation"
                  description="Create a conversation with a contact"
                  trigger={
                    <Button variant="outline" size="sm">
                      <Plus className="w-4 h-4" />
                      Create Conversation
                    </Button>
                  }
                  footer={
                    <div className="flex flex-col gap-2">
                      <SheetClose asChild>
                        <Button variant="outline">Close</Button>
                      </SheetClose>
                    </div>
                  }
                >
                  <CreateConversationForm />
                </CustomSheet>
              </EmptyContent>
            </Empty>
          </div>
        )}
      </div>
    </div>
  );
};
