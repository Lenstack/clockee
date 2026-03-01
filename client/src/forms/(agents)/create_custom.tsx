import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCreateAgent } from "@/hooks/use-agents";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createAgentCustomFormSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be at most 100 characters."),

  description: z
    .string()
    .max(500, "Description must be at most 500 characters.")
    .optional(),
});

type CreateAgentCustomFormValues = z.infer<typeof createAgentCustomFormSchema>;

export const CreateAgentCustomForm = () => {
  const { mutateAsync, isPending } = useCreateAgent();

  const form = useForm<CreateAgentCustomFormValues>({
    resolver: zodResolver(createAgentCustomFormSchema),
    defaultValues: {
      name: "",
      description: "",
    },
    mode: "onChange",
  });

  async function onSubmit(data: CreateAgentCustomFormValues) {
    try {
      await mutateAsync({
        name: data.name,
        description: data.description || "",
      });
      toast.success("Agent created successfully");
      form.reset();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create agent",
      );
    }
  }

  return (
    <form id="form-create-agent" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input
                  {...field}
                  id="name"
                  type="text"
                  placeholder="Agent Name"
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
                <FieldLabel htmlFor="description">Description</FieldLabel>
                <Textarea
                  {...field}
                  id="description"
                  placeholder="Agent description..."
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
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? "Creating Agent..." : "Create Agent"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
