# shadcn-react — Form Golden Template

```tsx
// components/<feature>/<Feature>Form.tsx
"use client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import type { CreateResourceRequest } from "@/lib/api/client"
import { Button, Form, FormControl, FormField, FormItem, FormLabel, FormMessage, Input } from "@/components/ui"
import { Loader2 } from "lucide-react"
import { useCreateResource } from "@/hooks/use-resources"

const schema = z.object({
    name: z.string().min(1, "Required").max(100, "Max 100 characters"),
}) satisfies z.ZodType<CreateResourceRequest>

export function ResourceForm({ onSuccess }: { onSuccess: () => void }) {
    const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })
    const { mutate, isPending } = useCreateResource()
    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(d => mutate(d, { onSuccess }))} className="space-y-4">
                <FormField name="name" control={form.control} render={({ field }) => (
                    <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl><Input placeholder="Resource name" {...field} /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />
                <Button type="submit" disabled={isPending}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                    Save Resource
                </Button>
            </form>
        </Form>
    )
}
```
