import { InfiniteScrollContainer } from "@/components/infinite-scroll-container";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { entities } from "@/generated/client";
import { useInfiniteContacts } from "@/hooks/use-contacts";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createConversationFormSchema = z.object({
  contactId: z.string(),
});

export const CreateConversationForm = () => {
  const {
    contacts,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteContacts(20);

  const form = useForm<z.infer<typeof createConversationFormSchema>>({
    resolver: zodResolver(createConversationFormSchema),
    mode: "onChange",
    defaultValues: {
      contactId: "",
    },
  });

  async function onSubmit(data: z.infer<typeof createConversationFormSchema>) {
    try {
      console.log(data);
    } catch (error) {
      console.error(error);
      toast.error("Unexpected error occurred.");
    }
  }

  const renderContactItem = (contact: entities.Customer) => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{contact.Name.slice(0, 20)}</ItemTitle>
        <ItemDescription>{contact.Email}</ItemDescription>
        <ItemDescription>{contact.Phone}</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="bg-card">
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
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No contacts</ItemTitle>
        <ItemDescription>You currently have no contacts.</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading contacts</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <Tabs defaultValue="select_contact">
      <TabsList>
        <TabsTrigger value="select_contact">Select contact</TabsTrigger>
        <TabsTrigger value="create_contact">New contact</TabsTrigger>
      </TabsList>
      <TabsContent value="select_contact">
        <div className="flex flex-col gap-2 pt-4">
          <InfiniteScrollContainer
            data={contacts}
            isLoading={isLoading}
            isError={isError}
            hasNextPage={hasNextPage ?? false}
            isFetchingNextPage={isFetchingNextPage}
            fetchNextPage={fetchNextPage}
            renderItem={renderContactItem}
            renderSkeleton={renderSkeleton}
            renderEmpty={renderEmpty}
            renderError={renderError}
            className="flex flex-col gap-2"
          />
        </div>
        <form onSubmit={form.handleSubmit(onSubmit)}></form>
      </TabsContent>
      <TabsContent value="create_contact"></TabsContent>
    </Tabs>
  );
};
