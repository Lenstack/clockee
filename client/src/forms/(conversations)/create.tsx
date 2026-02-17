import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useGetContacts } from "@/hooks/use-contacts";
import { useCreateConversation } from "@/hooks/use-conversations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createConversationFormSchema = z.object({
  contactId: z.string().min(1).max(36),
});

type CreateConversationFormValues = z.infer<
  typeof createConversationFormSchema
>;

export const CreateConversationForm = () => {
  const {
    data: resContacts,
    isLoading: isLoadingContacts,
    error: errorContacts,
  } = useGetContacts({ limit: 20, page: 1 });
  const { mutateAsync, isPending } = useCreateConversation();

  const form = useForm<CreateConversationFormValues>({
    resolver: zodResolver(createConversationFormSchema),
    defaultValues: {
      contactId: "",
    },
    mode: "onChange",
  });

  async function onSubmit(data: CreateConversationFormValues) {
    try {
      await mutateAsync({
        contactId: data.contactId,
      });
      toast.success("Conversation created successfully");
      form.reset();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to create conversation",
      );
    }
  }

  return (
    <form id="form-create-conversation" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <InputGroup className="w-full">
            <InputGroupInput placeholder="Search..." />
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">12 results</InputGroupAddon>
          </InputGroup>
        </FieldGroup>
        <FieldGroup>
          <RadioGroup className="w-full">
            {isLoadingContacts ? (
              <div>Loading...</div>
            ) : errorContacts ? (
              <div>Error: {errorContacts.message}</div>
            ) : (
              resContacts?.customers?.map((contact) => (
                <FieldLabel key={contact.Id} htmlFor={contact.Id}>
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldTitle>{contact.Name}</FieldTitle>
                      <FieldDescription>{contact.Email}</FieldDescription>
                    </FieldContent>
                    <RadioGroupItem value={contact.Id} id={contact.Id} />
                  </Field>
                </FieldLabel>
              ))
            )}
          </RadioGroup>
        </FieldGroup>
        <FieldGroup>
          <Field>
            <Button
              type="submit"
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? "Creating..." : "Create Conversation"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
