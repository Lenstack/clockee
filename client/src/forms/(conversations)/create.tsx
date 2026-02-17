import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { useCreateConversation } from "@/hooks/use-conversations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createConversationFormSchema = z.object({
  contactId: z.string(),
});

type CreateConversationFormValues = z.infer<
  typeof createConversationFormSchema
>;

export const CreateConversationForm = () => {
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
          <Controller
            name="contactId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="contact">Contact</FieldLabel>
                <Combobox items={[]}>
                  <ComboboxInput
                    placeholder="Select a framework"
                    {...field}
                    id="contact"
                  />
                  <ComboboxContent>
                    <ComboboxEmpty>No items found.</ComboboxEmpty>
                    <ComboboxList>
                      {(item) => (
                        <ComboboxItem key={item} value={item}>
                          {item}
                        </ComboboxItem>
                      )}
                    </ComboboxList>
                  </ComboboxContent>
                </Combobox>

                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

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
