/**
 * Services Form
 * 
 * Phase 5: Onboarding - Services Selection Step
 * Migrated from: /old/src/forms/(onboarding)/services.tsx
 * 
 * Collects service name, duration, and price during onboarding
 * Uses react-hook-form pattern from Phase 2
 */

import { Button } from '@/components/ui/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useOnboarding } from '@/hooks/use-onboarding';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import type { SubmitHandler } from 'react-hook-form';
import { toast } from 'sonner';
import * as z from 'zod';
import type { ServiceData } from '@/stores/onboarding.store';

const createServiceFormSchema = z.object({
  name: z
    .string()
    .min(2, 'Service name must be at least 2 characters.')
    .max(100, 'Service name must be at most 100 characters.'),
  duration: z
    .string()
    .min(1, 'Duration is required')
    .refine((val) => /^\d+$/.test(val), 'Duration must be a valid number')
    .refine(
      (val) => parseInt(val, 10) >= 5,
      'Duration must be at least 5 minutes',
    ),
  price: z
    .string()
    .min(1, 'Price is required')
    .refine(
      (val) => /^\d+(\.\d{1,2})?$/.test(val),
      'Price must be a valid number',
    )
    .refine(
      (val) => parseFloat(val) >= 0,
      'Price must be greater than or equal to 0',
    ),
});

type CreateServiceFormValues = z.infer<typeof createServiceFormSchema>;

/**
 * Services Form Component
 * 
 * Second step of the onboarding wizard
 * Collects: Service name, duration (minutes), and price
 */
export const ServicesForm = () => {
  const { addService, nextStep } = useOnboarding();

  const form = useForm<CreateServiceFormValues>({
    resolver: zodResolver(createServiceFormSchema),
    defaultValues: {
      name: '',
      duration: '',
      price: '',
    },
    mode: 'onChange',
  });

  const onSubmit: SubmitHandler<CreateServiceFormValues> = async (data) => {
    try {
      // Save to onboarding store
      const serviceData: ServiceData = {
        name: data.name,
        duration: parseInt(data.duration, 10),
        price: parseFloat(data.price),
      };
      addService(serviceData);

      // TODO: Call API when backend is ready
      // await submitServices([serviceData]);

      toast.success('Service created successfully');
      
      // Navigate to next step
      nextStep();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to create service',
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
              disabled={!form.formState.isValid}
            >
              Continue to Availability
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
