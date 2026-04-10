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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSession } from "@/hooks/use-session";
import { useUpdateOnboarding } from "@/hooks/use-onboarding";
import { useOnboardingStep } from "@/hooks/use-onboarding-step";
import { createServerApi } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createBusinessFormSchema = z.object({
  name: z
    .string()
    .min(2, "Business name must be at least 2 characters.")
    .max(100, "Business name must be at most 100 characters."),
  type: z.string().min(1, "Please select a business type."),
  country: z.string().min(1, "Please select a country."),
});

type CreateBusinessFormValues = z.infer<typeof createBusinessFormSchema>;

export const CreateBusinessForm = () => {
  const { currentOrganizationId } = useSession();
  const { setStep } = useOnboardingStep({ defaultStep: "business" });

  const { mutate: updateOnboarding, isPending } = useUpdateOnboarding(
    currentOrganizationId || "",
  );

  const form = useForm<CreateBusinessFormValues>({
    resolver: zodResolver(createBusinessFormSchema),
    defaultValues: {
      name: "",
      type: "",
      country: "",
    },
    mode: "onChange",
  });

  async function onSubmit(data: CreateBusinessFormValues) {
    if (!currentOrganizationId) {
      toast.error("No organization found");
      return;
    }

    try {
      const api = await createServerApi("private");

      // Store business type and country in metadata
      const metadata = {
        business_type: data.type,
        country: data.country,
      };

      await api.organizations.UpdateOrganization(currentOrganizationId, {
        name: data.name,
        metadata: metadata as unknown as Record<string, unknown>,
      });

      // Update onboarding step to 1 (Services)
      updateOnboarding({ onboardingStep: 1, onboardingCompleted: false });
      toast.success("Business details saved");
      setStep("services");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save business details",
      );
    }
  }

  return (
    <form id="form-create-business" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="business-name">Business Name</FieldLabel>
                <Input
                  {...field}
                  id="business-name"
                  type="text"
                  placeholder="Acme Services"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="type"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="business-type">Business Type</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="business-type">
                    <SelectValue placeholder="Select a business type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="salon">Salon</SelectItem>
                    <SelectItem value="clinic">Clinic</SelectItem>
                    <SelectItem value="gym">Gym</SelectItem>
                    <SelectItem value="restaurant">Restaurant</SelectItem>
                    <SelectItem value="coaching">Coaching</SelectItem>
                    <SelectItem value="consulting">Consulting</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="country"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="country">Country</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="country">
                    <SelectValue placeholder="Select a country" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="US">United States</SelectItem>
                    <SelectItem value="GB">United Kingdom</SelectItem>
                    <SelectItem value="CA">Canada</SelectItem>
                    <SelectItem value="AU">Australia</SelectItem>
                    <SelectItem value="IN">India</SelectItem>
                    <SelectItem value="DE">Germany</SelectItem>
                    <SelectItem value="FR">France</SelectItem>
                    <SelectItem value="IT">Italy</SelectItem>
                    <SelectItem value="ES">Spain</SelectItem>
                    <SelectItem value="MX">Mexico</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Field>
            <Button
              type="submit"
              disabled={!form.formState.isValid || isPending}
            >
              {isPending ? "Saving..." : "Continue to Services"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
