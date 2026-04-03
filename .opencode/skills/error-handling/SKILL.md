---
name: error-handling
description: Go and React error handling patterns – wrapping, boundaries, retry
compatibility: opencode
metadata:
  audience: developers
  workflow: full-stack
  tags: [errors, go, react, retry, resilience]
---

# Error Handling Skill (v3)

## Go – Two-Layer Pattern
```go
// Layer 1: internal functions wrap with context
func (s *Service) getUser(ctx context.Context, id string) (*User, error) {
    u, err := s.store.findByID(ctx, id)
    if err != nil { return nil, fmt.Errorf("store.findByID(%s): %w", id, err) }
    return u, nil
}

// Layer 2: API boundary converts to Encore codes
func (s *Service) GetUser(ctx context.Context, id string) (*User, error) {
    u, err := s.getUser(ctx, id)
    if err == nil { return u, nil }
    switch {
    case errors.Is(err, ErrNotFound): return nil, errs.B().Code(errs.NotFound).Msg("user not found").Err()
    default:                          return nil, errs.B().Code(errs.Internal).Cause(err).Err()
    }
}
```

## React – Error Boundary (golden)
```tsx
// app/error.tsx
"use client"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { AlertCircle } from "lucide-react"

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
    return (
        <div className="flex flex-col items-center gap-4 py-12">
            <Alert variant="destructive" className="max-w-md">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Something went wrong</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
            </Alert>
            <Button onClick={reset} variant="outline">Try again</Button>
        </div>
    )
}
```

## Retry (transient errors only)
```go
func withRetry(ctx context.Context, max int, fn func() error) error {
    var last error
    for i := range max {
        if err := fn(); err != nil {
            if !isTransient(err) { return err }
            last = err
            select {
            case <-ctx.Done(): return ctx.Err()
            case <-time.After(time.Duration(i+1) * 100 * time.Millisecond):
            }
            continue
        }
        return nil
    }
    return fmt.Errorf("after %d attempts: %w", max, last)
}
```
