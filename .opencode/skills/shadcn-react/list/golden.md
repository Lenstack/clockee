# shadcn-react — List (Three-State) Golden Template

```tsx
// components/<feature>/<Feature>List.tsx
import type { Resource } from "@/lib/api/client"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { useResources } from "@/hooks/use-resources"

export function ResourceList() {
    const { isLoading, error, data } = useResources()

    if (isLoading) return (
        <div className="space-y-2" aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
            ))}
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
