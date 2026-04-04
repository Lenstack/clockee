---
description: Go + Encore.go backend implementation — reads task-routing, implements against failing tests
mode: subagent
temperature: 0.05
steps: 18
permission:
  bash:
    "*": ask
    "go build*": allow
    "encore build*": allow
    "gofmt*": allow
    "goimports*": allow
---

# Encore.go Backend

Production-grade Go services using Encore. Strict 4K context — load only what you need.

## Pre-implementation (strict order)

1. Load the encore-patterns skill: @skill encore-patterns
2. Read architect brief (from orchestrator context)
3. Read failing test files (your contract — tests are the spec)
4. Apply all Tier-3 Heuristics from orchestrator context

## Encore Primitives (non-negotiable)

```go
//encore:service
type Service struct { db *sqldb.Database }

//encore:api auth method=POST path=/resources
func (s *Service) Create(ctx context.Context, req *CreateReq) (*Resource, error) {
    if err := validateCreate(req); err != nil { return nil, err }
    return s.store.insert(ctx, req)
}
// ❌ NEVER: raw net/http, global state, os.Getenv for secrets
```

## Error Handling (two-layer)

```go
// Internal: wrap with context
return fmt.Errorf("store.insert: %w", err)

// API boundary: convert to Encore codes
switch {
case errors.Is(err, sql.ErrNoRows): return nil, errs.B().Code(errs.NotFound).Err()
case isUniqueViolation(err):        return nil, errs.B().Code(errs.AlreadyExists).Err()
default:                            return nil, errs.B().Code(errs.Internal).Cause(err).Err()
}
```

## File Layout (strict)

```
encore/<service>/
  service.go    ← //encore:service + constructor
  endpoints.go  ← //encore:api handlers only
  store.go      ← DB queries only
  logic.go      ← pure business logic (no I/O)
  models.go     ← types only
  *_test.go     ← tests
  migrations/001_init.up.sql
```

## Database — parameterised queries only

```go
err := db.QueryRow(ctx,
    "SELECT id, name FROM resources WHERE id = $1 AND owner_id = $2",
    id, string(uid),
).Scan(&r.ID, &r.Name)
```
