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
import { ScrollArea } from "@/components/ui/scroll-area";
import { SheetClose } from "@/components/ui/sheet";
import { ConversationChat } from "@/containers/conversations/chat";
import { CreateConversationForm } from "@/forms/(conversations)/create";
import { useInfiniteGetConversations } from "@/hooks/use-conversations";
import { MessageCircle, Plus } from "lucide-react";

export const ConversationsPage = () => {
  const {
    conversations,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteGetConversations(20);

  return (
    <div className="h-full flex flex-col md:flex-row">
      <div className="border-b md:border-b-0 md:border-r md:basis-1/5 flex flex-col">
        <div className="p-4 border-b">
          <ButtonGroup className="w-full">
            <ButtonGroup className="w-full">
              <InputGroup>
                <InputGroupInput placeholder="Search Conversations..." />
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

        <ScrollArea className="flex-1"></ScrollArea>
      </div>
      <div className="hidden md:flex md:basis-4/5 justify-center items-center">
        <ConversationChat
          conversation={$conversationSelected.get() || null}
          unSelectConversation={() => clearSelectedConversation()}
        />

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
      </div>
    </div>
  );
};
