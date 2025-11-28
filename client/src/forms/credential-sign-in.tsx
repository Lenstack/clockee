"use client";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import Client, { Local } from "@/generated/client";
import { useAuth } from "@/lib/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const APIClient = new Client(Local, { auth: "" });

const CredentialsSignInFormSchema = z.object({
  email: z.string().email({
    message: "Please enter a valid email address",
  }),
  password: z.string().min(1, {
    message: "Password is required",
  }),
});

export const CredentialSignInForm = () => {
  const auth = useAuth();

  const form = useForm<z.infer<typeof CredentialsSignInFormSchema>>({
    resolver: zodResolver(CredentialsSignInFormSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof CredentialsSignInFormSchema>) {
    try {
      const response = await (
        await auth
      ).client.authentication.SignIn({
        email: values.email,
        password: values.password,
        two_factor_code: "",
      });

      // Assuming your generated client returns a session/token on success
      if (response.access_token) {
        toast.success("Signed in successfully");
        form.reset();
        // Optionally redirect or update auth context here
        // router.push("/dashboard");
      }
    } catch (error: any) {
      console.error("Sign-in error:", error);

      // Handle specific error codes if your API provides them
      if (error?.code === 401) {
        toast.error("Invalid email or password");
      } else if (error?.code === 429) {
        toast.error("Too many attempts. Please try again later.");
      } else {
        toast.error("Failed to sign in. Please try again.");
      }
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
                <Input
                  type="email"
                  placeholder="john-doe@example.com"
                  autoComplete="email"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel>Password</FormLabel>
              <FormControl>
                {/* Use PasswordInput if you have it, otherwise regular Input */}
                <Input
                  type="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  {...field}
                />
                {/* Or fallback to regular Input with type="password" */}
                {/* <Input type="password" placeholder="••••••••" {...field} /> */}
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          className="w-full"
          disabled={form.formState.isSubmitting || !form.formState.isValid}
        >
          {form.formState.isSubmitting ? "Signing in..." : "Sign In"}
        </Button>
      </form>
    </Form>
  );
};
