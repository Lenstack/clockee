---
name: encore-go-code-review
description: Review Encore Go code for best practices.
summary: "9-point review checklist: infrastructure placement, context, SQL injection, return types, error handling, idempotency."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore Go Code Review

## Critical Issues

### 1. Infrastructure Inside Functions

```go
// WRONG
func setup() {
    db := sqldb.NewDatabase("mydb", sqldb.DatabaseConfig{...})
}

// CORRECT: Package level
var db = sqldb.NewDatabase("mydb", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})
```

### 2. Missing Context Parameter

```go
// WRONG
//encore:api public method=GET path=/users/:id
func GetUser(params *GetUserParams) (*User, error) {}

// CORRECT
//encore:api public method=GET path=/users/:id
func GetUser(ctx context.Context, params *GetUserParams) (*User, error) {}
```

### 3. SQL Injection Risk

```go
// WRONG
query := fmt.Sprintf("SELECT * FROM users WHERE email = '%s'", email)

// CORRECT: Parameterized query
rows, err := db.Query(ctx, `SELECT * FROM users WHERE email = $1`, email)
```

### 4. Wrong Return Types

```go
// WRONG: Returning non-pointer struct
func GetUser(ctx context.Context, params *GetUserParams) (User, error) {}

// CORRECT: Return pointer to struct
func GetUser(ctx context.Context, params *GetUserParams) (*User, error) {}
```

### 5. Ignoring Errors

```go
// WRONG
user, _ := db.QueryRow(ctx, query, id)

// CORRECT
user, err := db.QueryRow(ctx, query, id)
if err != nil {
    return nil, err
}
```

## Warning Issues

### 6. Not Checking for ErrNoRows

```go
// BETTER: Check for not found specifically
if errors.Is(err, sqldb.ErrNoRows) {
    return nil, &errs.Error{Code: errs.NotFound, Message: "user not found"}
}
```

### 7. Public Internal Endpoints

```go
// CHECK: Should this be public?
//encore:api public method=POST path=/internal/cleanup

// BETTER: Use private for internal
//encore:api private
func CleanupJob(ctx context.Context) error {}
```

### 8. Non-Idempotent Subscription Handlers

```go
// RISKY: Could process twice with at-least-once delivery
// SAFER: Check before processing
if order.Status != "pending" {
    return nil  // Already processed
}
```

### 9. Not Closing Query Rows

```go
// WRONG: Rows not closed
rows, err := db.Query(ctx, `SELECT * FROM users`)

// CORRECT: Always close rows
rows, err := db.Query(ctx, `SELECT * FROM users`)
if err != nil { return nil, err }
defer rows.Close()
```

## Review Checklist

- [ ] All infrastructure at package level
- [ ] All API endpoints have `context.Context` as first parameter
- [ ] SQL uses parameterized queries (`$1`, `$2`, etc.)
- [ ] Response types are pointers
- [ ] Errors are handled, not ignored
- [ ] `sqldb.ErrNoRows` checked where appropriate
- [ ] Internal endpoints use `private` not `public`
- [ ] Subscription handlers are idempotent
- [ ] Query rows are closed with `defer rows.Close()`
- [ ] Migrations follow naming convention (`1_name.up.sql`)

## Output Format

```
[CRITICAL] [file:line] Description of issue
[WARNING] [file:line] Description of concern  
[GOOD] Notable good practice observed
```
