/**
 * Forgot Password Form
 * 
 * Phase 2: Migrated from /old/src/forms/(auth)/forgot-password.tsx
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

const forgotPasswordFormSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export const ForgotPasswordForm = () => {
  const { forgotPassword, isAuthenticating } = useAuth();

  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: {
      email: '',
    },
  });

  async function onSubmit(data: ForgotPasswordFormValues) {
    // TODO: Replace with real forgot password logic
    try {
      const message = await forgotPassword({ email: data.email });
      toast.success('Reset link sent', {
        description: message,
      });
      form.reset();
    } catch (error) {
      toast.error('Failed to send reset link', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    }
  }

  return (
    <form
      id="form-forgot-password"
      onSubmit={form.handleSubmit(onSubmit)}
    >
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
              {isAuthenticating ? 'Sending...' : 'Send Reset Link'}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
