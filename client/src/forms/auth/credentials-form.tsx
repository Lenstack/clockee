/**
 * Credentials Sign In Form
 * 
 * Phase 2: Migrated from /old/src/forms/(auth)/credentials.tsx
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

const credentialsFormSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

type CredentialsFormValues = z.infer<typeof credentialsFormSchema>;

export const CredentialsForm = () => {
  const { signIn, isAuthenticating } = useAuth();

  const form = useForm<CredentialsFormValues>({
    resolver: zodResolver(credentialsFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  async function onSubmit(data: CredentialsFormValues) {
    // TODO: Replace with real sign in logic
    try {
      await signIn(data);
      toast.success('Sign in successful!', {
        description: 'Redirecting you...',
      });
    } catch (error) {
      toast.error('Sign in failed', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    }
  }

  return (
    <form
      id="form-sign-in-with-credentials"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <FieldSet>
        <FieldGroup>
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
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
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input
                  {...field}
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="current-password"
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
              disabled={isAuthenticating || !form.formState.isValid}
            >
              {isAuthenticating ? 'Signing in...' : 'Sign In'}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
