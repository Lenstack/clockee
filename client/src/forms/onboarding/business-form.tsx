/**
 * Business Form
 * 
 * Phase 5: Onboarding - Business Information Step
 * Migrated from: /old/src/forms/(onboarding)/business.tsx
 * 
 * Collects business name, type, and country during onboarding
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
import type { BusinessData } from '@/stores/onboarding.store';

const createBusinessFormSchema = z.object({
  name: z
    .string()
    .min(2, 'Business name must be at least 2 characters.')
    .max(100, 'Business name must be at most 100 characters.'),
  type: z.string().min(1, 'Please select a business type.'),
  country: z.string().min(1, 'Please select a country.'),
});

type CreateBusinessFormValues = z.infer<typeof createBusinessFormSchema>;

/**
 * Business Information Form Component
 * 
 * First step of the onboarding wizard
 * Collects: Business name, type, and country
 */
export const BusinessForm = () => {
  const { saveBusinessData, nextStep, goToStep } = useOnboarding();

  const form = useForm<CreateBusinessFormValues>({
    resolver: zodResolver(createBusinessFormSchema),
    defaultValues: {
      name: '',
      type: '',
      country: '',
    },
    mode: 'onChange',
  });

  async function onSubmit(data: CreateBusinessFormValues) {
    try {
      // Save to onboarding store
      const businessData: BusinessData = {
        name: data.name,
        type: data.type,
        country: data.country,
      };
      saveBusinessData(businessData);

      // TODO: Call API when backend is ready
      // await submitBusinessInfo(businessData);

      toast.success('Business details saved');
      
      // Navigate to next step
      nextStep();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to save business details',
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
              disabled={!form.formState.isValid}
            >
              Continue to Services
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
