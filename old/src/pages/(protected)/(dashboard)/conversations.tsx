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
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SheetClose } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { entities } from "@/generated/client";
import { useInfiniteGetConversations } from "@/hooks/use-conversations";
import { useSearchParam } from "@/hooks/use-search-param";
import {
  CircleAlert,
  MessageCircle,
  Plus,
  RefreshCcw,
  Send,
} from "lucide-react";

export const ConversationsPage = () => {
  const { searchValue, onSearchValueChange, debouncedValue } = useSearchParam({
    paramKey: "search",
  });

  const {
    data: resConversations,
    fetchNextPage: fetchNextPageConversations,
    hasNextPage: hasNextPageConversations,
    isFetchingNextPage: isFetchingNextPageConversations,
    isLoading: isLoadingConversations,
    isError: isErrorConversations,
  } = useInfiniteGetConversations(20, debouncedValue);

  const Conversations =
    resConversations?.pages.flatMap(
      (resConversation) => resConversation.items,
    ) ?? [];

  const renderConversationItem = (conversation: entities.Conversation) => (
    <Item variant="outline" className="border-none">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{conversation.Channel}</ItemTitle>
        <ItemDescription>{conversation.CustomerId}</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="border-none">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  const renderEmpty = () => (
    <Item variant="outline" className="border-none">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No items</ItemTitle>
        <ItemDescription>You currently have no items.</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="border-none">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading items</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <div className="h-full flex flex-col md:flex-row">
      <div className="border-b md:border-b-0 md:border-r md:basis-1/5 flex flex-col">
        <div className="p-4 border-b">
          <ButtonGroup className="w-full">
            <ButtonGroup className="w-full">
              <InputGroup>
                <InputGroupInput
                  placeholder="Search Conversations..."
                  value={searchValue}
                  onChange={(e) => onSearchValueChange(e.target.value)}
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
                {/* CreateConversationForm disabled - backend API not ready */}
                <div className="p-4 text-center text-muted-foreground">
                  Create Conversation feature coming soon
                </div>
              </CustomSheet>
            </ButtonGroup>
          </ButtonGroup>
        </div>

        <ScrollArea className="h-[calc(90vh-10rem)]">
          {isLoadingConversations
            ? renderSkeleton()
            : isErrorConversations
              ? renderError()
              : Conversations?.length === 0
                ? renderEmpty()
                : Conversations.map((conversation) =>
                    renderConversationItem(conversation),
                  )}
          {hasNextPageConversations && (
            <div className="flex justify-center items-center">
              <Button
                onClick={() => fetchNextPageConversations()}
                disabled={isFetchingNextPageConversations}
                variant="outline"
                size="icon-lg"
                className="rounded-full"
              >
                <RefreshCcw
                  className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageConversations ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
          )}
        </ScrollArea>
      </div>
      <div className="hidden md:flex md:basis-4/5 justify-center items-center">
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
                {/* CreateConversationForm disabled - backend API not ready */}
                <div className="p-4 text-center text-muted-foreground">
                  Create Conversation feature coming soon
                </div>
              </CustomSheet>
            </EmptyContent>
          </Empty>
        </div>
      </div>
    </div>
  );
};
