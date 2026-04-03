---
name: shadcn-react
description: React 19 + Next.js App Router + shadcn/ui – production patterns
compatibility: opencode
metadata:
  audience: frontend-developers
  workflow: frontend
  tags: [react, nextjs, shadcn, typescript, tailwind]
---

# React + shadcn/ui Production Skill (v2)

## Core Rule
Server Components by default. shadcn/ui exclusively. Contract types from Encore client.

## Server Component (golden – data page)
```tsx
// app/(feature)/page.tsx
import type { Resource } from "@/lib/api/client"

async function getResources(): Promise<Resource[]> {
    const res = await fetch(`${process.env.ENCORE_API_URL}/resources`, {
        headers: { Authorization: `Bearer ${await getServerToken()}` },
        next: { revalidate: 30 },
    })
    if (!res.ok) throw new Error("Failed to fetch resources")
    return res.json()
}

export default async function ResourcesPage() {
    const resources = await getResources()
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold">Resources</h1>
            <ResourceList resources={resources} />
        </div>
    )
}
```

## Client Component (golden – mutation form)
```tsx
// components/resources/ResourceForm.tsx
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

## Three-State Component (golden – data view)
```tsx
export function ResourceList() {
    const { isLoading, error, data } = useResources()
    if (isLoading) return (
        <div className="space-y-2" aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
    )
    if (error) return (
        <Alert variant="destructive" role="alert">
            <AlertTitle>Failed to load</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
        </Alert>
    )
    if (!data?.length) return (
        <div className="flex flex-col items-center py-16 text-muted-foreground">
            <p>No resources yet.</p>
            <p className="text-sm">Create your first one above.</p>
        </div>
    )
    return (
        <ul className="space-y-2">
            {data.map(r => <ResourceCard key={r.id} resource={r} />)}
        </ul>
    )
}
```

## Learned in Production
(Auto-updated by Reflector and Dreamer agents)
