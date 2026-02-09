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

const createOrganizationFormSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be at most 100 characters."),
  slug: z
    .string()
    .min(3, "Slug must be at least 3 characters.")
    .max(50, "Slug must be at most 50 characters.")
    .regex(/^[a-zA-Z0-9]+$/, "Slug must be alphanumeric."),
});

export const CreateOrganizationForm = () => {
  const form = useForm<z.infer<typeof createOrganizationFormSchema>>({
    resolver: zodResolver(createOrganizationFormSchema),
    defaultValues: {
      name: "",
      slug: "",
    },
  });

  async function onSubmit(data: z.infer<typeof createOrganizationFormSchema>) {
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.CreateOrganization({
        name: data.name,
        slug: data.slug,
      });

      if (response.code === 201) {
        toast.success("Organization created successfully!");
        form.reset();
        return;
      }

      toast.error(response.message ?? "Failed to create organization.");
      console.error(response);
    } catch (error) {
      console.error(error);
      toast.error("Unexpected error occurred.");
    }
  }

  return (
    <form id="form-create-organization" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="name">Organization Name</FieldLabel>
                <Input
                  {...field}
                  id="name"
                  type="text"
                  placeholder="Acme Inc."
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="slug"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="slug">Slug</FieldLabel>
                <Input
                  {...field}
                  id="slug"
                  type="text"
                  placeholder="acme-inc"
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
                : "Create Organization"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
