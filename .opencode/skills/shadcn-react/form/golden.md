---
name: shadcn-react-form
summary: "react-hook-form + zod + shadcn Field components — golden form pattern for Clockee."
token_hint: full
---

# Golden Template — React Form (react-hook-form + zod + shadcn)

## Complete Form Pattern

```typescript
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldLabel,
  FieldError,
  FieldGroup,
  FieldSet,
} from "@/components/ui/field";

// 1. Zod schema
const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address"),
  duration: z.coerce.number().min(5, "Minimum 5 minutes").max(480, "Maximum 8 hours"),
  price: z.coerce.number().min(0, "Price cannot be negative"),
  description: z.string().max(500).optional().default(""),
});

type FormData = z.infer<typeof formSchema>;

// 2. Form component
export function CreateServiceForm({ onSuccess }: { onSuccess?: () => void }) {
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      duration: 30,
      price: 0,
      description: "",
    },
    mode: "onChange",
  });

  const { control, handleSubmit, formState: { isSubmitting, isValid } } = form;

  const createMutation = useCreateService();

  const onSubmit = async (data: FormData) => {
    try {
      await createMutation.mutateAsync(data);
      toast.success("Service created successfully");
      form.reset();
      onSuccess?.();
    } catch (err) {
      toast.error(err?.message || "Failed to create service");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          {/* Text input */}
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Controller
              name="name"
              control={control}
              render={({ field, fieldState }) => (
                <>
                  <Input {...field} placeholder="e.g. Haircut" />
                  {fieldState.error && (
                    <FieldError>{fieldState.error.message}</FieldError>
                  )}
                </>
              )}
            />
          </Field>

          {/* Email input */}
          <Field>
            <FieldLabel>Email</FieldLabel>
            <Controller
              name="email"
              control={control}
              render={({ field, fieldState }) => (
                <>
                  <Input {...field} type="email" placeholder="email@example.com" />
                  {fieldState.error && (
                    <FieldError>{fieldState.error.message}</FieldError>
                  )}
                </>
              )}
            />
          </Field>

          {/* Number input */}
          <Field>
            <FieldLabel>Duration (minutes)</FieldLabel>
            <Controller
              name="duration"
              control={control}
              render={({ field, fieldState }) => (
                <>
                  <Input {...field} type="number" min={5} max={480} />
                  {fieldState.error && (
                    <FieldError>{fieldState.error.message}</FieldError>
                  )}
                </>
              )}
            />
          </Field>
        </FieldGroup>
      </FieldSet>

      <Button type="submit" disabled={isSubmitting || !isValid}>
        {isSubmitting ? "Creating..." : "Create Service"}
      </Button>
    </form>
  );
}
```

## Select Field Pattern

```typescript
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

<Field>
  <FieldLabel>Role</FieldLabel>
  <Controller
    name="role"
    control={control}
    render={({ field, fieldState }) => (
      <>
        <Select onValueChange={field.onChange} value={field.value}>
          <SelectTrigger>
            <SelectValue placeholder="Select a role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="member">Member</SelectItem>
            <SelectItem value="viewer">Viewer</SelectItem>
          </SelectContent>
        </Select>
        {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
      </>
    )}
  />
</Field>
```

## Form Rules

1. **Zod schema first** — define validation before form
2. **`mode: "onChange"`** — real-time validation feedback
3. **`Controller` wrapper** — for all shadcn components (Input, Select, etc.)
4. **`FieldError` conditional** — only render when `fieldState.error` exists
5. **Submit button disabled** — `disabled={isSubmitting || !isValid}`
6. **Toast feedback** — `sonner` for success/error
7. **Reset on success** — `form.reset()` after successful submission
8. **Use `z.coerce.number()`** — for number inputs (HTML returns strings)
