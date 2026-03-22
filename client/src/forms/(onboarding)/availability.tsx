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

  async function onSubmit(data: CreateAvailabilityFormValues) {
    try {
      // TODO: Add API call to create availability
      console.log("Availability data:", data);
      toast.success("Availability set successfully");
      form.reset();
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
            <Button type="submit" disabled={!form.formState.isValid}>
              Complete Setup
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
