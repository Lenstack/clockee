/**
 * Magic Link Form
 * 
 * Phase 2: Migrated from /old/src/forms/(auth)/magic-link.tsx
 * Uses React Hook Form + Zod for validation
 * 
 * TODO: Replace mock submission with real API call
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
import { useAuth } from '@/hooks/use-auth';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import * as z from 'zod';

const magicLinkFormSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

type MagicLinkFormValues = z.infer<typeof magicLinkFormSchema>;

export const MagicLinkForm = () => {
  const { sendMagicLink, isAuthenticating } = useAuth();

  const form = useForm<MagicLinkFormValues>({
    resolver: zodResolver(magicLinkFormSchema),
    defaultValues: {
      email: '',
    },
  });

  async function onSubmit(data: MagicLinkFormValues) {
    // TODO: Replace with real magic link logic
    try {
      const message = await sendMagicLink(data.email);
      toast.success('Magic link sent', {
        description: message,
      });
      form.reset();
    } catch (error) {
      toast.error('Failed to send magic link', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    }
  }

  return (
    <form id="form-magic-link" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="email">Email Address</FieldLabel>
                <Input
                  {...field}
                  id="email"
                  type="email"
                  placeholder="max.leiter@example.com"
                  autoComplete="email"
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
              className="w-full"
              disabled={isAuthenticating}
            >
              {isAuthenticating ? 'Sending...' : 'Send Magic Link'}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
