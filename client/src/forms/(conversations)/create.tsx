import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getContacts,
  selectContact,
} from "@/stores/(contacts)/contacts.actions";
import { $filteredContacts } from "@/stores/(contacts)/contacts.selectors";
import {
  $contactError,
  $contactLoading,
} from "@/stores/(contacts)/contacts.store";
import { zodResolver } from "@hookform/resolvers/zod";
import { useStore } from "@nanostores/react";
import { CircleAlert, Send } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createConversationFormSchema = z.object({
  contactId: z.string(),
});

export const CreateConversationForm = () => {
  const contacts = useStore($filteredContacts);

  const contactLoading = useStore($contactLoading);
  const contactError = useStore($contactError);

  useEffect(() => {
    getContacts({ limit: 10, page: 1 });
  }, []);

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

  let contactsContent;
  if (contactLoading) {
    contactsContent = Array.from({ length: 10 }).map((_, key) => (
      <Item key={key} className="p-0">
        <ItemContent className="grid gap-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-32" />
        </ItemContent>
        <ItemActions>
          <Skeleton className="size-10 shrink-0 rounded-full" />
        </ItemActions>
      </Item>
    ));
  } else if (contactError) {
    contactsContent = (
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
  } else if (!contacts || contacts.length === 0) {
    contactsContent = (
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
  } else {
    contactsContent = contacts.map((contact, key) => (
      <Item
        key={key}
        variant="outline"
        className="bg-card"
        onClick={() => selectContact(contact.Id)}
      >
        <ItemMedia variant="icon">
          <Send className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{contact.Name}</ItemTitle>
          <ItemDescription>{contact.Email}</ItemDescription>
        </ItemContent>
      </Item>
    ));
  }

  return (
    <Tabs defaultValue="select_contact">
      <TabsList>
        <TabsTrigger value="select_contact">Select contact</TabsTrigger>
        <TabsTrigger value="create_contact">New contact</TabsTrigger>
      </TabsList>
      <TabsContent value="select_contact">
        <div className="flex flex-col gap-2 pt-4">{contactsContent}</div>
        <form onSubmit={form.handleSubmit(onSubmit)}></form>
      </TabsContent>
      <TabsContent value="create_contact"></TabsContent>
    </Tabs>
  );
};
