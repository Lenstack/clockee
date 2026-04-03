# shadcn-react — Server Component Data Fetching Golden Template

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

## Server vs Client Decision
```
Is this component interactive? (event handlers, useState, browser APIs)
  YES → "use client" directive required
  NO  → Server Component (default) — NEVER add "use client" unnecessarily
```
