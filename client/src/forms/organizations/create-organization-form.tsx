import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useCreateOrganization } from "@/hooks/use-organizations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

const createOrganizationFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters."),
  slug: z.string().min(3, "Slug must be at least 3 characters."),
});

type CreateOrganizationFormValues = z.infer<
  typeof createOrganizationFormSchema
>;

export const CreateOrganizationForm = () => {
  const { mutate: createOrganizationMutation, isPending } =
    useCreateOrganization();

  const form = useForm<CreateOrganizationFormValues>({
    resolver: zodResolver(createOrganizationFormSchema),
    defaultValues: {
      name: "",
      slug: "",
    },
  });

  async function onSubmit(data: CreateOrganizationFormValues) {
    createOrganizationMutation({
      name: data.name,
      slug: data.slug,
    });

    form.reset();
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
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input
                  {...field}
                  id="name"
                  type="text"
                  placeholder="Acme Inc"
                  autoComplete="organization"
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
                  autoComplete="off"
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
              className="w-full"
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? "Creating organization..." : "Create Organization"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
