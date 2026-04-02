---
name: shadcn-react
description: React 19 + Next.js App Router + shadcn/ui production patterns
compatibility: opencode
metadata:
  audience: frontend-developers
  workflow: frontend
  tags: [react, nextjs, shadcn, typescript, tailwind]
---

# React + shadcn/ui Production Skill

## Core Philosophy
Server Components by default. Client Components only when necessary.
shadcn/ui components only — no raw HTML interactive elements.

## Component Classification
```tsx
// Server Component (default): no "use client"
// - Can async/await
// - Can fetch data directly
// - Cannot use useState, useEffect, event handlers

// Client Component: needs "use client"
// - Can use hooks
// - Can handle events
// - Runs in browser
```

## Data Fetching (Server)
```tsx
// app/products/page.tsx
export default async function ProductsPage() {
    const products = await fetch(`${process.env.ENCORE_API_URL}/products`, {
        next: { revalidate: 60 }, // ISR – revalidate every 60s
    }).then(r => r.json())

    return <ProductList products={products} />
}
```

## Data Fetching (Client – mutations and real-time)
```tsx
// hooks/use-products.ts
import useSWR from "swr"
import { Product } from "@/lib/api/types"

export function useProducts() {
    return useSWR<Product[]>("/api/products", fetcher, {
        revalidateOnFocus: false,
    })
}

export function useCreateProduct() {
    const { mutate } = useSWRConfig()
    return useMutation({
        mutationFn: (data: CreateProductInput) =>
            fetch("/api/products", { method: "POST", body: JSON.stringify(data) }).then(r => r.json()),
        onSuccess: () => mutate("/api/products"),
    })
}
```

## Form Pattern
```tsx
const schema = z.object({
    name: z.string().min(1, "Name is required").max(100),
    price: z.number().min(0, "Price must be non-negative"),
})

export function ProductForm({ onSuccess }: { onSuccess: () => void }) {
    const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })
    const { mutate, isPending } = useCreateProduct()

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(data => mutate(data, { onSuccess }))}>
                <FormField name="name" control={form.control} render={({ field }) => (
                    <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />
                <Button type="submit" disabled={isPending}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Product
                </Button>
            </form>
        </Form>
    )
}
```

## Table Pattern
```tsx
// Use shadcn DataTable with TanStack Table
import { DataTable } from "@/components/ui/data-table"
import { columns } from "./columns"  // ColumnDef<Product>[]

<DataTable columns={columns} data={products} />
```

## Theming
```tsx
// Always use CSS variables, never hardcode colours
// ✅ className="bg-primary text-primary-foreground"
// ❌ className="bg-blue-600 text-white"  // breaks dark mode
```

## Learned in Production
(Auto-updated by Reflector and Dreamer agents)

