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

const forgotPasswordFormSchema = z.object({
  email: z.email("Please enter a valid email address."),
});

export const ForgotPasswordForm = () => {
  const form = useForm<z.infer<typeof forgotPasswordFormSchema>>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: {
      email: "",
    },
  });

  async function onSubmit(data: z.infer<typeof forgotPasswordFormSchema>) {
    try {
      const api = await createServerApi("public");
      const response = await api.authentication.ForgetPassword({
        email: data.email,
      });
      if (response.code === 200) {
        toast.success(response.message || "If an account exists, you will receive a reset link.");
      } else {
        toast.error(response.message || "Failed to send reset link.");
      }
    } catch (error) {
      toast.error("An error occurred: " + String(error));
      console.error(error);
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
            <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Sending..." : "Send Reset Link"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};