---
name: error-handling
description: Go and React error handling patterns
compatibility: opencode
metadata:
  audience: developers
  workflow: full-stack
  tags: [errors, go, react, resilience]
---

# Error Handling Skill

## Go – Wrapping and Context
```go
// Always add context when wrapping errors
func (s *Service) getUser(ctx context.Context, id string) (*User, error) {
    u, err := s.store.FindByID(ctx, id)
    if err != nil {
        return nil, fmt.Errorf("getUser %s: %w", id, err)
    }
    return u, nil
}

// At service boundary, convert to Encore error
func (s *Service) GetUser(ctx context.Context, id string) (*User, error) {
    u, err := s.getUser(ctx, id)
    if err != nil {
        if errors.Is(err, ErrNotFound) {
            return nil, errs.B().Code(errs.NotFound).Msg("user not found").Err()
        }
        return nil, errs.B().Code(errs.Internal).Cause(err).Err()
    }
    return u, nil
}
```

## React – Error Boundaries
```tsx
// app/error.tsx (route-level error boundary)
"use client"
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

## Retry Pattern (Go – for transient failures)
```go
func withRetry(ctx context.Context, maxAttempts int, fn func() error) error {
    var lastErr error
    for attempt := range maxAttempts {
        if err := fn(); err != nil {
            if !isTransient(err) { return err }
            lastErr = err
            wait := time.Duration(attempt+1) * 100 * time.Millisecond
            select {
            case <-ctx.Done(): return ctx.Err()
            case <-time.After(wait):
            }
            continue
        }
        return nil
    }
    return fmt.Errorf("after %d attempts: %w", maxAttempts, lastErr)
}
```

