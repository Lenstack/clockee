/**
 * Create Organization Form
 * 
 * Phase 6: Organizations - Form for creating new organizations
 * Migrated from old/src/forms/(organizations)/create.tsx
 * 
 * Features:
 * - react-hook-form with Zod validation
 * - Name and slug fields
 * - Loading state during creation
 * - Success/error toast notifications
 * 
 * TODO: Replace mock API calls with real backend integration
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
import { useCreateOrganization } from '@/hooks/use-organizations';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import * as z from 'zod';

/**
 * Create organization form schema
 */
const createOrganizationFormSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be at most 100 characters.'),
  slug: z
    .string()
    .min(3, 'Slug must be at least 3 characters.')
    .max(50, 'Slug must be at most 50 characters.')
    .regex(/^[a-zA-Z0-9-]+$/, 'Slug must be alphanumeric (dashes allowed).'),
});

/**
 * Form values type
 */
type CreateOrganizationFormValues = z.infer<
  typeof createOrganizationFormSchema
>;

/**
 * Create organization form component
 * 
 * Allows users to create a new organization with name and slug
 */
export const CreateOrganizationForm = () => {
  const { mutateAsync, isPending } = useCreateOrganization();

  const form = useForm<CreateOrganizationFormValues>({
    resolver: zodResolver(createOrganizationFormSchema),
    defaultValues: {
      name: '',
      slug: '',
    },
    mode: 'onChange',
  });

  /**
   * Handle form submission
   */
  async function onSubmit(data: CreateOrganizationFormValues) {
    try {
      await mutateAsync({
        name: data.name,
        slug: data.slug,
      });
      toast.success('Organization created successfully');
      form.reset();
      // TODO: Close sheet after successful creation
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to create organization',
      );
    }
  }

  return (
    <form id="form-create-organization" onSubmit={form.handleSubmit(onSubmit)}>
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

          <Field>
            <Button
              type="submit"
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? 'Creating...' : 'Create Organization'}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
