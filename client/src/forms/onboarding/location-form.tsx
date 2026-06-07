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

const locationFormSchema = z.object({
  address: z.string().min(5, "Please enter your full address."),
  city: z.string().min(2, "City is required."),
  state: z.string().min(1, "State is required."),
  phone: z.string().min(7, "Please enter a valid phone number."),
  timezone: z.string().min(1, "Please select a timezone."),
});

type LocationFormValues = z.infer<typeof locationFormSchema>;

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "America/Phoenix",
  "America/Toronto",
  "America/Vancouver",
  "America/Mexico_City",
  "America/Sao_Paulo",
  "America/Buenos_Aires",
  "America/Bogota",
  "America/Lima",
  "America/Santiago",
  "Europe/London",
  "Europe/Paris",
  "Europe/Madrid",
  "Europe/Berlin",
  "Europe/Rome",
  "Europe/Lisbon",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Seoul",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Africa/Lagos",
  "UTC",
];

interface LocationFormProps {
  organizationId: string;
  defaultAddress?: string;
  defaultPhone?: string;
  defaultTimezone?: string;
  onSuccess: () => void;
}

export function LocationForm({
  organizationId,
  defaultAddress = "",
  defaultPhone = "",
  defaultTimezone = "UTC",
  onSuccess,
}: LocationFormProps) {
  const { mutate: updateOrg, isPending } = useUpdateOrganization();

  const form = useForm<LocationFormValues>({
    resolver: zodResolver(locationFormSchema),
    defaultValues: {
      address: defaultAddress,
      city: "",
      state: "",
      phone: defaultPhone,
      timezone: defaultTimezone,
    },
  });

  async function onSubmit(data: LocationFormValues) {
    const fullAddress = `${data.address}, ${data.city}, ${data.state}`;

    updateOrg(
      {
        organizationId,
        request: {
          name: "",
          slug: "",
          image: "",
          website: "",
          phone: data.phone,
          address: fullAddress,
          timezone: data.timezone,
          locale: "",
          metadata: {},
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
    <form id="form-location" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="address"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="address">Address</FieldLabel>
                <Input
                  {...field}
                  id="address"
                  type="text"
                  placeholder="123 Main Street, Suite 100"
                  autoComplete="street-address"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <div className="grid grid-cols-2 gap-4">
            <Controller
              name="city"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel htmlFor="city">City</FieldLabel>
                  <Input
                    {...field}
                    id="city"
                    type="text"
                    placeholder="Miami"
                    autoComplete="address-level2"
                  />
                  {fieldState.error && (
                    <FieldError>{fieldState.error.message}</FieldError>
                  )}
                </Field>
              )}
            />

            <Controller
              name="state"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel htmlFor="state">State</FieldLabel>
                  <Input
                    {...field}
                    id="state"
                    type="text"
                    placeholder="FL"
                    autoComplete="address-level1"
                  />
                  {fieldState.error && (
                    <FieldError>{fieldState.error.message}</FieldError>
                  )}
                </Field>
              )}
            />
          </div>

          <Controller
            name="phone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="phone">Phone Number</FieldLabel>
                <Input
                  {...field}
                  id="phone"
                  type="tel"
                  placeholder="+1 (555) 123-4567"
                  autoComplete="tel"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="timezone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="timezone">Timezone</FieldLabel>
                <NativeSelect
                  id="timezone"
                  value={field.value}
                  onChange={field.onChange}
                >
                  {TIMEZONES.map((tz) => (
                    <NativeSelectOption key={tz} value={tz}>
                      {tz}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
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
