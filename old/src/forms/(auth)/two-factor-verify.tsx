import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createServerApi } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const twoFactorVerifyFormSchema = z.object({
  code: z.string().length(6, "Verification code must be 6 digits."),
});

interface TwoFactorVerifyFormProps {
  onSuccess: () => void;
  isEnabling?: boolean;
}

export const TwoFactorVerifyForm = ({ onSuccess, isEnabling = true }: TwoFactorVerifyFormProps) => {
  const form = useForm<z.infer<typeof twoFactorVerifyFormSchema>>({
    resolver: zodResolver(twoFactorVerifyFormSchema),
    defaultValues: {
      code: "",
    },
  });

  async function onSubmit(data: z.infer<typeof twoFactorVerifyFormSchema>) {
    try {
      const api = await createServerApi("private");
      
      if (isEnabling) {
        // Verify the code after enabling
        const response = await api.authentication.VerifyTwoFactor({
          code: data.code,
        });
        if (response.code === 200) {
          toast.success("Two-factor authentication enabled successfully!");
          onSuccess();
        } else {
          toast.error(response.message || "Invalid verification code.");
        }
      } else {
        // Disable 2FA
        const response = await api.authentication.DisableTwoFactor({
          code: data.code,
        });
        if (response.code === 200) {
          toast.success("Two-factor authentication disabled.");
          onSuccess();
        } else {
          toast.error(response.message || "Invalid verification code.");
        }
      }
    } catch (error) {
      toast.error("An error occurred: " + String(error));
      console.error(error);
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
                  {isEnabling ? "Verification Code" : "Enter code to disable"}
                </FieldLabel>
                <Input
                  {...field}
                  id="code"
                  type="text"
                  placeholder="000000"
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="one-time-code"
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
        <Button type="submit" className="w-full mt-4" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Verifying..." : isEnabling ? "Enable 2FA" : "Disable 2FA"}
        </Button>
      </FieldSet>
    </form>
  );
};