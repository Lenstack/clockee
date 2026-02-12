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
      <TabsContent value="select_contact" className="pt-8">
        <div className="flex w-full max-w-xs flex-col gap-7">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-full" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
      </TabsContent>
      <TabsContent value="create_contact"></TabsContent>
    </Tabs>
  );
};
