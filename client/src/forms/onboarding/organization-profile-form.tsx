import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { useUpdateOrganization } from "@/hooks/use-organizations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

const profileFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters."),
  slug: z.string().min(2, "Slug must be at least 2 characters."),
  specialty: z.string().min(1, "Please select a specialty."),
  website: z.string().url("Please enter a valid URL.").or(z.literal("")),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

const SPECIALTIES = [
  { value: "general", label: "General Clinic" },
  { value: "dental", label: "Dental Clinic" },
  { value: "physiotherapy", label: "Physiotherapy" },
  { value: "dermatology", label: "Dermatology / Aesthetics" },
  { value: "psychology", label: "Psychology / Therapy" },
  { value: "chiropractic", label: "Chiropractic" },
  { value: "nutrition", label: "Nutrition / Dietetics" },
  { value: "optometry", label: "Optometry" },
  { value: "pediatrics", label: "Pediatrics" },
  { value: "other", label: "Other" },
];

interface OrganizationProfileFormProps {
  organizationId: string;
  defaultName?: string;
  defaultSlug?: string;
  onSuccess: () => void;
}

export function OrganizationProfileForm({
  organizationId,
  defaultName = "",
  defaultSlug = "",
  onSuccess,
}: OrganizationProfileFormProps) {
  const { mutate: updateOrg, isPending } = useUpdateOrganization();
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  const generateSlug = useCallback((name: string): string => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
  }, []);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: defaultName,
      slug: defaultSlug,
      specialty: "",
      website: "",
    },
  });

  const handleNameChange = useCallback(
    (name: string, onChange: (value: string) => void) => {
      onChange(name);
      if (!slugManuallyEdited) {
        form.setValue("slug", generateSlug(name), {
          shouldValidate: false,
        });
      }
    },
    [slugManuallyEdited, generateSlug, form],
  );

  async function onSubmit(data: ProfileFormValues) {
    updateOrg(
      {
        organizationId,
        request: {
          name: data.name,
          slug: data.slug,
          website: data.website,
          image: "",
          phone: "",
          address: "",
          timezone: "",
          locale: "",
          metadata: { specialty: data.specialty },
          settings: {},
        },
      },
      {
        onSuccess: () => {
          form.reset();
          onSuccess();
        },
      },
    );
  }

  return (
    <form
      id="form-organization-profile"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <FieldSet>
        <FieldGroup>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="name">Clinic Name</FieldLabel>
                <Input
                  {...field}
                  id="name"
                  type="text"
                  placeholder="e.g. SmileCare Dental"
                  autoComplete="organization"
                  onChange={(e) =>
                    handleNameChange(e.target.value, field.onChange)
                  }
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
                <FieldLabel htmlFor="slug">URL Slug</FieldLabel>
                <Input
                  {...field}
                  id="slug"
                  type="text"
                  placeholder="smilecare-dental"
                  autoComplete="off"
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    field.onChange(e);
                  }}
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="specialty"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="specialty">Clinic Specialty</FieldLabel>
                <NativeSelect
                  id="specialty"
                  value={field.value}
                  onChange={field.onChange}
                >
                  <NativeSelectOption value="" disabled>
                    Select a specialty...
                  </NativeSelectOption>
                  {SPECIALTIES.map((s) => (
                    <NativeSelectOption key={s.value} value={s.value}>
                      {s.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="website"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="website">Website</FieldLabel>
                <Input
                  {...field}
                  id="website"
                  type="url"
                  placeholder="https://example.com"
                  autoComplete="url"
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
              {isPending ? "Saving..." : "Continue"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
}
