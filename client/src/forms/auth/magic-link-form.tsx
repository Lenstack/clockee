import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSignInMagicLink } from "@/hooks/use-auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

const magicLinkFormSchema = z.object({
  email: z.email("Please enter a valid email address."),
});

type MagicLinkFormValues = z.infer<typeof magicLinkFormSchema>;

export const MagicLinkForm = () => {
  const { mutate: signInMagicLinkMutation, isPending } = useSignInMagicLink();

  const form = useForm<MagicLinkFormValues>({
    resolver: zodResolver(magicLinkFormSchema),
    defaultValues: {
      email: "",
    },
  });

  async function onSubmit(data: MagicLinkFormValues) {
    signInMagicLinkMutation({
      email: data.email,
    });

    form.reset();
  }

  return (
    <form
      id="form-sign-in-with-magicLink"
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
          <Field>
            <Button
              type="submit"
              className="w-full"
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? "Signing in..." : "Sign In"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
