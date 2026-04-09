import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSession } from "@/hooks/use-session";
import { useUpdateOnboarding } from "@/hooks/use-onboarding";
import { useOnboardingStep } from "@/hooks/use-onboarding-step";
import { createServerApi } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import type { SubmitHandler } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createServiceFormSchema = z.object({
  name: z
    .string()
    .min(2, "Service name must be at least 2 characters.")
    .max(100, "Service name must be at most 100 characters."),
  duration: z
    .string()
    .min(1, "Duration is required")
    .refine((val) => /^\d+$/.test(val), "Duration must be a valid number")
    .refine(
      (val) => parseInt(val, 10) >= 5,
      "Duration must be at least 5 minutes",
    ),
  price: z
    .string()
    .min(1, "Price is required")
    .refine(
      (val) => /^\d+(\.\d{1,2})?$/.test(val),
      "Price must be a valid number",
    )
    .refine(
      (val) => parseFloat(val) >= 0,
      "Price must be greater than or equal to 0",
    ),
});

type CreateServiceFormValues = z.infer<typeof createServiceFormSchema>;

export const CreateServiceForm = () => {
  const { currentOrganizationId } = useSession();
  const { setStep } = useOnboardingStep({ defaultStep: "business" });

  const { mutate: updateOnboarding, isPending } = useUpdateOnboarding(
    currentOrganizationId || "",
  );

  const form = useForm<CreateServiceFormValues>({
    resolver: zodResolver(createServiceFormSchema),
    defaultValues: {
      name: "",
      duration: "",
      price: "",
    },
    mode: "onChange",
  });

  const onSubmit: SubmitHandler<CreateServiceFormValues> = async (data) => {
    if (!currentOrganizationId) {
      toast.error("No organization found");
      return;
    }

    try {
      const api = await createServerApi("private");

      // Create the service
      await api.scheduling.CreateService({
        name: data.name,
        duration_minutes: parseInt(data.duration, 10),
        price: parseFloat(data.price),
        currency: "USD",
        is_active: true,
        requires_approval: false,
        category: "General",
        buffer_before: 0,
        buffer_after: 0,
        max_capacity: 1,
        color: "#6366F1",
        visibility: "public",
        booking_notice: 60,
        cancellation_policy: "free",
      });

      // Update onboarding step to 2 (Availability)
      updateOnboarding({ onboardingStep: 2, onboardingCompleted: false });
      toast.success("Service created successfully");
      setStep("availability");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create service",
      );
    }
  };

  return (
    <form id="form-create-service" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="service-name">Service Name</FieldLabel>
                <Input
                  {...field}
                  id="service-name"
                  type="text"
                  placeholder="Hair Cut"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="duration"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="service-duration">
                  Duration (minutes)
                </FieldLabel>
                <Input
                  {...field}
                  id="service-duration"
                  type="number"
                  placeholder="30"
                  min="5"
                  step="5"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="price"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="service-price">Price</FieldLabel>
                <Input
                  {...field}
                  id="service-price"
                  type="number"
                  placeholder="25.00"
                  min="0"
                  step="0.01"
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
              disabled={!form.formState.isValid || isPending}
            >
              {isPending ? "Creating..." : "Continue to Availability"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
