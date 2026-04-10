/**
 * Availability Form
 * 
 * Phase 5: Onboarding - Availability Setup Step
 * Migrated from: /old/src/forms/(onboarding)/availability.tsx
 * 
 * Collects availability template and schedule during onboarding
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useOnboarding } from '@/hooks/use-onboarding';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import * as z from 'zod';
import type { AvailabilityData } from '@/stores/onboarding.store';

const createAvailabilityFormSchema = z
  .object({
    template: z.string().min(1, 'Please select an availability template.'),
    customStartTime: z.string().optional(),
    customEndTime: z.string().optional(),
    customDays: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.template === 'custom') {
        return data.customStartTime && data.customEndTime && data.customDays;
      }
      return true;
    },
    {
      message: 'Please fill in custom availability details.',
      path: ['customStartTime'],
    },
  );

type CreateAvailabilityFormValues = z.infer<
  typeof createAvailabilityFormSchema
>;

// Map template values to day ranges
const templateDays: Record<string, number[]> = {
  'mon-fri-9-6': [1, 2, 3, 4, 5], // Monday to Friday
  'mon-sat-9-3': [1, 2, 3, 4, 5, 6], // Monday to Saturday
};

// Map template to time range
const templateTimes: Record<string, { start: string; end: string }> = {
  'mon-fri-9-6': { start: '09:00', end: '18:00' },
  'mon-sat-9-3': { start: '09:00', end: '15:00' },
};

/**
 * Availability Form Component
 * 
 * Third step of the onboarding wizard
 * Collects: Availability template and schedule
 */
export const AvailabilityForm = () => {
  const { saveAvailabilityData, complete } = useOnboarding();

  const form = useForm<CreateAvailabilityFormValues>({
    resolver: zodResolver(createAvailabilityFormSchema),
    defaultValues: {
      template: '',
      customStartTime: '',
      customEndTime: '',
      customDays: '',
    },
    mode: 'onChange',
  });

  const selectedTemplate = form.watch('template');

  async function onSubmit(data: CreateAvailabilityFormValues) {
    try {
      let days: number[] = [];
      let startTime = data.customStartTime || '';
      let endTime = data.customEndTime || '';

      if (data.template !== 'custom') {
        days = templateDays[data.template] || [];
        const times = templateTimes[data.template];
        if (times) {
          startTime = times.start;
          endTime = times.end;
        }
      } else {
        // For custom template, use default weekdays
        // TODO: Implement proper day selector UI
        days = [1, 2, 3, 4, 5];
      }

      // Save to onboarding store
      const availabilityData: AvailabilityData = {
        template: data.template,
        days,
        startTime,
        endTime,
      };
      saveAvailabilityData(availabilityData);

      // TODO: Call API when backend is ready
      // await submitAvailability(availabilityData);

      toast.success('Availability set successfully');
      
      // Mark onboarding as complete
      complete();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to set availability',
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

          {selectedTemplate === 'custom' && (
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
              disabled={!form.formState.isValid}
            >
              Complete Setup
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
