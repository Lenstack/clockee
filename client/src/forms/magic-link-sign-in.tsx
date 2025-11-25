"use client";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import Client, { Local } from "@/generated/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const APIClient = new Client(Local, { auth: "" });

const MagicLinkSignInFormSchema = z.object({
  email: z.email({
    message: "Please enter a valid email address",
  }),
});

export const MagicLinkSignInForm = () => {
  const form = useForm<z.infer<typeof MagicLinkSignInFormSchema>>({
    resolver: zodResolver(MagicLinkSignInFormSchema),
    defaultValues: {
      email: "",
    },
  });

  async function onSubmit(values: z.infer<typeof MagicLinkSignInFormSchema>) {
    try {
      const response = await APIClient.authentication.SignInMagicLink({
        email: values.email,
      });

      if (response.code === 409) {
        toast.warning("Magic link already sent recently");
        form.reset();
        return;
      }

      toast.success("Magic link sent successfully");
      form.reset();
    } catch (error) {
      toast.error("Failed to send magic link");
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input placeholder="john-doe@example.com" {...field} />
              </FormControl>
              <FormDescription>
                Enter your email address to receive a magic link.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          className="w-full"
          disabled={form.formState.isSubmitting || !form.formState.isValid}
        >
          {form.formState.isSubmitting ? "Submitting..." : "Send Magic Link"}
        </Button>
      </form>
    </Form>
  );
};
