/**
 * Two-Factor Verify Form
 * 
 * Phase 2: Migrated from /old/src/forms/(auth)/two-factor-verify.tsx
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
import * as z from 'zod';

const twoFactorVerifyFormSchema = z.object({
  code: z.string().length(6, 'Verification code must be 6 digits.'),
});

type TwoFactorVerifyFormValues = z.infer<typeof twoFactorVerifyFormSchema>;

interface TwoFactorVerifyFormProps {
  /** Callback on successful verification */
  onSuccess: () => void;
  /** Whether enabling or disabling 2FA */
  isEnabling?: boolean;
}

export const TwoFactorVerifyForm = ({
  onSuccess,
  isEnabling = true,
}: TwoFactorVerifyFormProps) => {
  const { verifyTwoFactor } = useAuth();
  const isVerifying = false; // Placeholder - not implemented yet

  const form = useForm<TwoFactorVerifyFormValues>({
    resolver: zodResolver(twoFactorVerifyFormSchema),
    defaultValues: {
      code: '',
    },
  });

  async function onSubmit(data: TwoFactorVerifyFormValues) {
    // Call verifyTwoFactor with code string
    const success = await verifyTwoFactor(data.code);
    if (success) {
      console.log('2FA verified (placeholder - not implemented yet)');
    }
  }

  return (
    <form
      id="form-two-factor-verify"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <FieldSet>
        <FieldGroup>
          <Controller
            name="code"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="code">
                  {isEnabling ? 'Verification Code' : 'Enter code to disable'}
                </FieldLabel>
                <Input
                  {...field}
                  id="code"
                  type="text"
                  placeholder="000000"
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className="text-center text-2xl tracking-widest"
                />
                <p className="text-sm text-muted-foreground mt-1">
                  Enter the 6-digit code from your authenticator app.
                </p>
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />
        </FieldGroup>
        <Button
          type="submit"
          className="w-full mt-4"
          disabled={isVerifying || !form.formState.isValid}
        >
          {isVerifying
            ? 'Verifying...'
            : isEnabling
              ? 'Enable 2FA'
              : 'Disable 2FA'}
        </Button>
      </FieldSet>
    </form>
  );
};
