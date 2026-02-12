import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createServerApi } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createConversationFormSchema = z.object({
  title: z
    .string()
    .min(2, "Title must be at least 2 characters.")
    .max(150, "Title must be at most 150 characters."),
  description: z
    .string()
    .max(500, "Description must be at most 500 characters.")
    .optional(),
});

export const CreateConversationForm = () => {
  const form = useForm<z.infer<typeof createConversationFormSchema>>({
    resolver: zodResolver(createConversationFormSchema),
    mode: "onChange",
    defaultValues: {
      title: "",
      description: "",
    },
  });

  async function onSubmit(data: z.infer<typeof createConversationFormSchema>) {
    try {
    } catch (error) {
      console.error(error);
      toast.error("Unexpected error occurred.");
    }
  }

  return (
    <form id="form-create-conversation" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="title"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="title">Conversation Title</FieldLabel>
                <Input
                  {...field}
                  id="title"
                  type="text"
                  placeholder="Project Discussion"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="description"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="description">
                  Description (Optional)
                </FieldLabel>
                <Input
                  {...field}
                  id="description"
                  type="text"
                  placeholder="Short description about this conversation"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Field>
            <Button
              type="submit"
              disabled={form.formState.isSubmitting || !form.formState.isValid}
            >
              {form.formState.isSubmitting
                ? "Creating..."
                : "Create Conversation"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
