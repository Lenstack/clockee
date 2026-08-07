import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSendEmailVerification } from "@/hooks/use-auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

const sendEmailVerificationFormSchema = z.object({
  email: z.email("Please enter a valid email address."),
});

type SendEmailVerificationFormValues = z.infer<
  typeof sendEmailVerificationFormSchema
>;

export const SendEmailVerificationForm = () => {
  const { mutate: sendEmailMutation, isPending } = useSendEmailVerification();

  const form = useForm<SendEmailVerificationFormValues>({
    resolver: zodResolver(sendEmailVerificationFormSchema),
    defaultValues: {
      email: "",
    },
  });

  async function onSubmit(data: SendEmailVerificationFormValues) {
    sendEmailMutation({
      email: data.email,
    });

    form.reset();
  }

  return (
    <form
      id="form-send-email-verification"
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
                  placeholder="Enter your email"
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
              disabled={
                isPending ||
                !form.formState.isValid ||
                form.formState.isSubmitting
              }
            >
              {isPending ? "Sending..." : "Send Verification Code"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
