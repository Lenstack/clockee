import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useVerifyEmail } from "@/hooks/use-auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

const emailVerificationFormSchema = z.object({
  token: z.string().min(1, "Verification code is required."),
});

type EmailVerificationFormValues = z.infer<typeof emailVerificationFormSchema>;

interface EmailVerificationFormProps {
  email?: string;
  onResend?: () => void;
}

export const EmailVerificationForm = ({
  email,
  onResend,
}: EmailVerificationFormProps) => {
  const { mutate: verifyEmailMutation, isPending } = useVerifyEmail();

  const form = useForm<EmailVerificationFormValues>({
    resolver: zodResolver(emailVerificationFormSchema),
    defaultValues: {
      token: "",
    },
  });

  async function onSubmit(data: EmailVerificationFormValues) {
    verifyEmailMutation({
      token: data.token,
    });

    form.reset();
  }

  return (
    <form id="form-verify-email" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <Controller
            name="token"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="token">Verification Code</FieldLabel>
                <Input
                  {...field}
                  id="token"
                  type="text"
                  placeholder="Enter your 6-digit code"
                  autoComplete="one-time-code"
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
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? "Verifying..." : "Verify Email"}
            </Button>
          </Field>
          {onResend && (
            <p className="text-sm text-muted-foreground">
              Didn't receive the code?{" "}
              <Button
                type="button"
                variant="link"
                className="p-0 h-auto"
                onClick={onResend}
              >
                Resend
              </Button>
            </p>
          )}
          {email && (
            <p className="text-sm text-muted-foreground">
              We sent a verification code to <strong>{email}</strong>
            </p>
          )}
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
