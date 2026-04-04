---
name: error-handling
summary: "Error wrapping in Go, Encore error codes, React error boundaries, user-facing messages."
token_hint: full
compatibility: opencode
---

# Error Handling — Clockee Go + React

## Go Error Handling (Encore)

### Use `errs` Package for All API Errors

```go
import "encore.dev/beta/errs"
```

### Error Code Mapping

| Encore Code | HTTP Status | Use Case |
|---|---|---|
| `errs.OK` | 200 | Success (rarely used explicitly) |
| `errs.Canceled` | 499 | Request canceled by client |
| `errs.Unknown` | 500 | Unknown error |
| `errs.InvalidArgument` | 400 | Validation failure, bad input |
| `errs.DeadlineExceeded` | 504 | Timeout |
| `errs.NotFound` | 404 | Resource not found |
| `errs.AlreadyExists` | 409 | Duplicate resource |
| `errs.PermissionDenied` | 403 | Authenticated but not authorized |
| `errs.Unauthenticated` | 401 | Missing/invalid auth token |
| `errs.ResourceExhausted` | 429 | Rate limited |
| `errs.FailedPrecondition` | 400 | Business rule violation |
| `errs.Aborted` | 409 | Concurrent modification |
| `errs.OutOfRange` | 400 | Value out of acceptable range |
| `errs.Unimplemented` | 501 | Endpoint not implemented |
| `errs.Internal` | 500 | Server error |
| `errs.Unavailable` | 503 | Service unavailable |
| `errs.DataLoss` | 500 | Data corruption |

### Error Construction Pattern

```go
// Validation error
if err := shared.Validate(req); err != nil {
    return nil, errs.B().Code(errs.InvalidArgument).Err()
}

// Not found with detail
return nil, errs.B().Code(errs.NotFound).
    Meta("resource", "service").
    Meta("id", id).
    Msg("service not found").Err()

// Wrap external error
result, err := stripeClient.Charges.Create(params)
if err != nil {
    return nil, errs.B().Code(errs.Internal).
        Cause(err).
        Msg("failed to create Stripe charge").Err()
}

// Business rule violation
if subscription.Status != "active" {
    return nil, errs.B().Code(errs.FailedPrecondition).
        Meta("current_status", subscription.Status).
        Msg("subscription must be active").Err()
}
```

### Error Chain Inspection

```go
import "errors"

// Check error type
if errs.Code(err) == errs.NotFound {
    // handle not found
}

// Check wrapped error
if errors.Is(err, pgx.ErrNoRows) {
    return nil, errs.B().Code(errs.NotFound).Msg("not found").Err()
}
```

## React Error Handling

### Three-State Data Views

```typescript
const { data, isLoading, error } = useGetServices();

if (isLoading) return <Spinner />;
if (error) return <Empty title="Failed to load" description={error.message} />;
if (!data?.items?.length) return <Empty title="No services" />;
```

### Form Error Handling

```typescript
const mutation = useCreateService();

const onSubmit = async (data: FormData) => {
  try {
    await mutation.mutateAsync(data);
    toast.success("Service created");
  } catch (err) {
    // Encore errors have .message and .code
    toast.error(err?.message || "Failed to create service");
  }
};
```

### Error Boundary Pattern

```typescript
class ErrorBoundary extends React.Component {
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    rlog.error("UI error", { error: error.message, componentStack: info.componentStack });
  }
}
```

## Clockee-Specific Error Patterns

- **Auth errors**: Return `errs.Unauthenticated` for expired tokens, `errs.PermissionDenied` for role checks
- **Stripe errors**: Wrap Stripe errors with `errs.Internal`, log the raw error, return user-friendly message
- **Webhook errors**: Return HTTP 200 to Stripe/Meta even on processing failure (log internally, retry via pub/sub)
- **Pub/Sub errors**: At-least-once delivery — handlers must be idempotent, use `event.EventID` for dedup
