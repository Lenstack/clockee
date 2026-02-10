import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createServerApi } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const inviteMemberFormSchema = z.object({
  email: z.email("Please enter a valid email address."),
  role: z.enum(["admin", "member"], {
    message: "Role is required.",
  }),
});

type InviteMemberFormValues = z.infer<typeof inviteMemberFormSchema>;

export const InviteMemberForm = () => {
  const form = useForm<InviteMemberFormValues>({
    resolver: zodResolver(inviteMemberFormSchema),
    defaultValues: {
      email: "",
      role: "member",
    },
    mode: "onChange",
  });

  async function onSubmit(data: InviteMemberFormValues) {
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.CreateInvitation(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        {
          email: data.email,
          role: data.role,
        },
      );

      if (response.code === 201) {
        toast.success("Invitation sent successfully!");
        form.reset();
        return;
      }

      toast.error(response.message ?? "Failed to send invitation.");
      console.error(response);
    } catch (error) {
      console.error(error);
      toast.error("Unexpected error occurred.");
    }
  }

  return (
    <form id="form-invite-member" onSubmit={form.handleSubmit(onSubmit)}>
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
                  placeholder="user@example.com"
                />
                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Controller
            name="role"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>Role</FieldLabel>

                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-45">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="owner">Owner</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="member">Member</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>

                {fieldState.error && (
                  <FieldError>{fieldState.error.message}</FieldError>
                )}
              </Field>
            )}
          />

          <Field>
            <Button
              type="submit"
              disabled={form.formState.isSubmitting || !form.formState.isValid}
            >
              {form.formState.isSubmitting
                ? "Sending Invite..."
                : "Invite Member"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
