import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { JSONValue } from "@/generated/client";
import { useUpdateOrganization } from "@/hooks/use-organizations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const updateOrganizationFormSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be at most 100 characters."),
  slug: z
    .string()
    .min(3, "Slug must be at least 3 characters.")
    .max(50, "Slug must be at most 50 characters.")
    .regex(/^[a-zA-Z0-9-]+$/, "Slug must be alphanumeric."),
  image: z.url("Image must be a valid URL."),
  website: z.url("Website must be a valid URL."),
  phone: z
    .string()
    .min(10, "Phone must be at least 10 characters.")
    .max(20, "Phone must be at most 20 characters."),
  address: z
    .string()
    .min(5, "Address must be at least 5 characters.")
    .max(255, "Address must be at most 255 characters."),
  timezone: z
    .string()
    .min(3, "Timezone must be at least 3 characters.")
    .max(50, "Timezone must be at most 50 characters."),
  locale: z
    .string()
    .min(2, "Locale must be at least 2 characters.")
    .max(50, "Locale must be at most 50 characters."),
  metadata: z.any(),
  settings: z.any(),
});

type UpdateOrganizationFormValues = z.infer<
  typeof updateOrganizationFormSchema
>;

interface UpdateOrganizationFormProps {
  organizationId: string;
  defaultValues: {
    name: string;
    slug: string;
    image: string;
    website: string;
    phone: string;
    address: string;
    timezone: string;
    locale: string;
    metadata: JSONValue;
    settings: JSONValue;
  };
}

export const UpdateOrganizationForm = ({
  organizationId,
  defaultValues,
}: UpdateOrganizationFormProps) => {
  const { mutateAsync, isPending } = useUpdateOrganization();

  const form = useForm<UpdateOrganizationFormValues>({
    resolver: zodResolver(updateOrganizationFormSchema),
    defaultValues,
    mode: "onChange",
  });

  async function onSubmit(data: UpdateOrganizationFormValues) {
    try {
      await mutateAsync({
        organizationId: organizationId,
        name: data.name,
        slug: data.slug,
        image: data.image,
        website: data.website,
        phone: data.phone,
        address: data.address,
        timezone: data.timezone,
        locale: data.locale,
        metadata: data.metadata,
        settings: data.settings,
      });

      toast.success("Organization updated successfully");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update organization",
      );
    }
  }

  return (
    <form id="form-update-organization" onSubmit={form.handleSubmit(onSubmit)}>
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
                  placeholder="Acme Corporation"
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
                  placeholder="acme-corporation"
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
              {isPending ? "Updating..." : "Update Organization"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
