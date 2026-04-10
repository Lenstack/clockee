/**
 * Update Organization Form
 * 
 * Phase 6: Organizations - Form for updating existing organizations
 * Migrated from old/src/forms/(organizations)/update.tsx
 * 
 * Features:
 * - react-hook-form with Zod validation
 * - Comprehensive organization fields (name, slug, image, website, etc.)
 * - Pre-populated with existing organization data
 * - Loading state during update
 * - Success/error toast notifications
 * 
 * TODO: Replace mock API calls with real backend integration
 * TODO: Add image upload functionality
 * TODO: Add metadata and settings form fields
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
import { useUpdateOrganization } from '@/hooks/use-organizations';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import * as z from 'zod';

/**
 * Update organization form schema
 */
const updateOrganizationFormSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be at most 100 characters.'),
  slug: z
    .string()
    .min(3, 'Slug must be at least 3 characters.')
    .max(50, 'Slug must be at most 50 characters.')
    .regex(/^[a-zA-Z0-9-]+$/, 'Slug must be alphanumeric (dashes allowed).'),
  image: z
    .string()
    .url('Image must be a valid URL.')
    .or(z.literal(''))
    .optional(),
  website: z
    .string()
    .url('Website must be a valid URL.')
    .or(z.literal(''))
    .optional(),
  phone: z
    .string()
    .min(10, 'Phone must be at least 10 characters.')
    .max(20, 'Phone must be at most 20 characters.')
    .or(z.literal(''))
    .optional(),
  address: z
    .string()
    .min(5, 'Address must be at least 5 characters.')
    .max(255, 'Address must be at most 255 characters.')
    .or(z.literal(''))
    .optional(),
  timezone: z
    .string()
    .min(3, 'Timezone must be at least 3 characters.')
    .max(50, 'Timezone must be at most 50 characters.')
    .default('UTC'),
  locale: z
    .string()
    .min(2, 'Locale must be at least 2 characters.')
    .max(50, 'Locale must be at most 50 characters.')
    .default('en-US'),
  metadata: z.record(z.unknown()).optional(),
  settings: z.record(z.unknown()).optional(),
});

/**
 * Form values type
 */
type UpdateOrganizationFormValues = z.infer<
  typeof updateOrganizationFormSchema
>;

/**
 * Update organization form props
 */
interface UpdateOrganizationFormProps {
  organizationId: string;
  defaultValues: {
    name: string;
    slug: string;
    image?: string | null;
    website?: string | null;
    phone?: string | null;
    address?: string | null;
    timezone?: string;
    locale?: string;
    metadata?: Record<string, unknown>;
    settings?: Record<string, unknown>;
  };
}

/**
 * Update organization form component
 * 
 * Allows users to update organization details
 */
export const UpdateOrganizationForm = ({
  organizationId,
  defaultValues,
}: UpdateOrganizationFormProps) => {
  const { mutateAsync, isPending } = useUpdateOrganization();

  const form = useForm<UpdateOrganizationFormValues>({
    resolver: zodResolver(updateOrganizationFormSchema),
    defaultValues: {
      name: defaultValues.name || '',
      slug: defaultValues.slug || '',
      image: defaultValues.image || '',
      website: defaultValues.website || '',
      phone: defaultValues.phone || '',
      address: defaultValues.address || '',
      timezone: defaultValues.timezone || 'UTC',
      locale: defaultValues.locale || 'en-US',
      metadata: defaultValues.metadata || {},
      settings: defaultValues.settings || {},
    },
    mode: 'onChange',
  });

  /**
   * Handle form submission
   */
  async function onSubmit(data: UpdateOrganizationFormValues) {
    try {
      await mutateAsync({
        organizationId: organizationId,
        name: data.name,
        slug: data.slug,
        image: data.image || null,
        website: data.website || null,
        phone: data.phone || null,
        address: data.address || null,
        timezone: data.timezone,
        locale: data.locale,
        metadata: data.metadata,
        settings: data.settings,
      });

      toast.success('Organization updated successfully');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to update organization',
      );
    }
  }

  return (
    <form id="form-update-organization" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="name">Organization Name</FieldLabel>
                <Input
                  {...field}
                  id="name"
                  type="text"
                  placeholder="Acme Corporation"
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
                  placeholder="acme-corporation"
                />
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
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="phone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="phone">Phone</FieldLabel>
                <Input
                  {...field}
                  id="phone"
                  type="tel"
                  placeholder="+1-555-0100"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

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
                  placeholder="123 Business Ave, City, Country"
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
                <Input
                  {...field}
                  id="timezone"
                  type="text"
                  placeholder="America/New_York"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="locale"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="locale">Locale</FieldLabel>
                <Input
                  {...field}
                  id="locale"
                  type="text"
                  placeholder="en-US"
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
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? 'Updating...' : 'Update Organization'}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
