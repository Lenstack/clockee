"use client";

import { createOrganizationAction } from "@/actions/auth-actions";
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
import { PRIVATE_ROUTES } from "@/constants/routes";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const CreateOrganizationSchema = z.object({
  name: z.string().min(2, {
    message: "Organization name must be at least 2 characters",
  }),
  slug: z
    .string()
    .min(2, {
      message: "Organization slug must be at least 2 characters",
    })
    .regex(/^[a-zA-Z0-9]+$/, {
      message: "Slug may contain only letters and numbers",
    }),
});

export const CreateOrganizationForm = () => {
  const router = useRouter();

  const form = useForm<z.infer<typeof CreateOrganizationSchema>>({
    resolver: zodResolver(CreateOrganizationSchema),
    defaultValues: {
      name: "",
      slug: "",
    },
  });

  // Helper: sanitize slug to backend rules (alphanumeric only)
  function sanitizeSlug(value: string) {
    return value.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  }

  async function onSubmit(values: z.infer<typeof CreateOrganizationSchema>) {
    try {
      const sanitizedSlug = sanitizeSlug(values.slug);

      const response = await createOrganizationAction({
        name: values.name,
        slug: sanitizedSlug,
      });

      if (!response) {
        toast.error("Failed to create organization. Please try again.");
        return;
      }

      if (response) {
        toast.success("Organization created successfully!");
        form.reset();
        router.push(PRIVATE_ROUTES.ORGS);
      }
    } catch (error: any) {
      console.error("Organization creation error:", error);

      if (error?.code === 409) {
        toast.error("An organization with this name already exists.");
      } else if (error?.code === 429) {
        toast.error("Too many attempts. Please try again later.");
      } else {
        toast.error("Failed to create organization. Please try again.");
      }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel>Organization Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="Acme Corporation"
                  autoComplete="off"
                  {...field}
                  onChange={(e) => {
                    field.onChange(e);
                    // Auto-fill slug based on name until user edits slug manually
                    const auto = sanitizeSlug(e.target.value);
                    form.setValue("slug", auto, { shouldValidate: true });
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem className="space-y-1.5">
              <FormLabel>Slug</FormLabel>
              <FormControl>
                <Input
                  placeholder="acmecorporation"
                  autoComplete="off"
                  {...field}
                  onChange={(e) => {
                    const sanitized = sanitizeSlug(e.target.value);
                    field.onChange(sanitized);
                  }}
                  disabled
                />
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
          {form.formState.isSubmitting ? "Creating..." : "Create Organization"}
        </Button>
      </form>
    </Form>
  );
};
