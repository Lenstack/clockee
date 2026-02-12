import { Item, ItemActions, ItemContent } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createConversationFormSchema = z.object({
  contactId: z.string(),
});

export const CreateConversationForm = () => {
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

  return (
    <Tabs defaultValue="select_contact">
      <TabsList>
        <TabsTrigger value="select_contact">Select contact</TabsTrigger>
        <TabsTrigger value="create_contact">New contact</TabsTrigger>
      </TabsList>
      <TabsContent value="select_contact">
        <div className="flex flex-col gap-7 pt-4">
          {Array.from({ length: 10 }).map((_, key) => (
            <Item key={key} className="p-0">
              <ItemContent className="grid gap-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-32" />
              </ItemContent>
              <ItemActions>
                <Skeleton className="size-10 shrink-0 rounded-full" />
              </ItemActions>
            </Item>
          ))}
        </div>
        <form onSubmit={form.handleSubmit(onSubmit)}></form>
      </TabsContent>
      <TabsContent value="create_contact"></TabsContent>
    </Tabs>
  );
};
