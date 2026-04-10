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

const createAvailabilityFormSchema = z
  .object({
    template: z.string().min(1, "Please select an availability template."),
    customStartTime: z.string().optional(),
    customEndTime: z.string().optional(),
    customDays: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.template === "custom") {
        return data.customStartTime && data.customEndTime && data.customDays;
      }
      return true;
    },
    {
      message: "Please fill in custom availability details.",
      path: ["customStartTime"],
    },
  );

type CreateAvailabilityFormValues = z.infer<
  typeof createAvailabilityFormSchema
>;

export const CreateAvailabilityForm = () => {
  const { currentOrganizationId } = useSession();
  const { setStep } = useOnboardingStep({ defaultStep: "business" });

  const { mutate: updateOnboarding, isPending } = useUpdateOnboarding(
    currentOrganizationId || "",
  );

  const form = useForm<CreateAvailabilityFormValues>({
    resolver: zodResolver(createAvailabilityFormSchema),
    defaultValues: {
      template: "",
      customStartTime: "",
      customEndTime: "",
      customDays: "",
    },
    mode: "onChange",
  });

  const selectedTemplate = form.watch("template");

  // Get the current user's staff ID from the session
  const staffId = session?.staffs?.[0]?.id;

  // Map template values to day ranges
  const templateDays: Record<string, number[]> = {
    "mon-fri-9-6": [1, 2, 3, 4, 5], // Monday to Friday
    "mon-sat-9-3": [1, 2, 3, 4, 5, 6], // Monday to Saturday
  };

  // Map template to time range
  const templateTimes: Record<string, { start: string; end: string }> = {
    "mon-fri-9-6": { start: "09:00", end: "18:00" },
    "mon-sat-9-3": { start: "09:00", end: "15:00" },
  };

  async function onSubmit(data: CreateAvailabilityFormValues) {
    if (!currentOrganizationId) {
      toast.error("No organization found");
      return;
    }

    if (!staffId) {
      toast.error("No staff member found");
      return;
    }

    try {
      const api = await createServerApi("private");

      let days: number[] = [];
      let startTime = data.customStartTime || "";
      let endTime = data.customEndTime || "";

      if (data.template !== "custom") {
        days = templateDays[data.template] || [];
        const times = templateTimes[data.template];
        if (times) {
          startTime = times.start;
          endTime = times.end;
        }
      } else {
        // Parse custom days - simple implementation
        // In a real app, you'd want a proper day selector
        days = [1, 2, 3, 4, 5]; // Default to weekdays
      }

      // Create availability for each day
      // TODO: Replace with actual CreateAvailability endpoint when backend is ready
      for (const dayOfWeek of days) {
        // Stub - backend API not ready yet
        console.log("Would create availability for day", dayOfWeek, {
          staff_id: staffId,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
        });
      }
      toast.success("Availability set (stub - backend not ready)");

      // Update onboarding step to 3 (Complete)
      updateOnboarding({ onboardingStep: 3, onboardingCompleted: false });
      toast.success("Availability set successfully");
      setStep("complete");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to set availability",
      );
    }
  }

  return (
    <form id="form-create-availability" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="template"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="availability-template">
                  Availability Template
                </FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="availability-template">
                    <SelectValue placeholder="Select an availability template" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mon-fri-9-6">
                      Monday - Friday: 9:00 AM - 6:00 PM
                    </SelectItem>
                    <SelectItem value="mon-sat-9-3">
                      Monday - Saturday: 9:00 AM - 3:00 PM
                    </SelectItem>
                    <SelectItem value="custom">
                      Personalized Schedule
                    </SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          {selectedTemplate === "custom" && (
            <>
              <Controller
                name="customDays"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel htmlFor="custom-days">Days</FieldLabel>
                    <Input
                      {...field}
                      id="custom-days"
                      type="text"
                      placeholder="e.g., Monday - Friday"
                    />
                    {fieldState.error && (
                      <FieldError>{fieldState.error.message}</FieldError>
                    )}
                  </Field>
                )}
              />

              <Controller
                name="customStartTime"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel htmlFor="custom-start-time">
                      Start Time
                    </FieldLabel>
                    <Input {...field} id="custom-start-time" type="time" />
                    {fieldState.error && (
                      <FieldError>{fieldState.error.message}</FieldError>
                    )}
                  </Field>
                )}
              />

              <Controller
                name="customEndTime"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel htmlFor="custom-end-time">End Time</FieldLabel>
                    <Input {...field} id="custom-end-time" type="time" />
                    {fieldState.error && (
                      <FieldError>{fieldState.error.message}</FieldError>
                    )}
                  </Field>
                )}
              />
            </>
          )}

          <Field>
            <Button
              type="submit"
              disabled={!form.formState.isValid || isPending}
            >
              {isPending ? "Setting up..." : "Complete Setup"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
