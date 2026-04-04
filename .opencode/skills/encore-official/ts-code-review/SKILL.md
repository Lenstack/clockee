---
name: encore-ts-code-review
description: Review Encore.ts code for best practices and anti-patterns.
summary: "9-point review checklist: infrastructure placement, imports, service imports, error handling, SQL injection, idempotency, secrets."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore.ts Code Review

## Critical Issues

### 1. Infrastructure Inside Functions

```typescript
// WRONG
async function setup() {
  const db = new SQLDatabase("mydb", { migrations: "./migrations" });
}

// CORRECT: Package level
const db = new SQLDatabase("mydb", { migrations: "./migrations" });
```

### 2. Using require() Instead of import

```typescript
// WRONG
const { api } = require("encore.dev/api");

// CORRECT
import { api } from "encore.dev/api";
```

### 3. Wrong Service Import Pattern

```typescript
// WRONG: Direct import
import { getUser } from "../user/api";

// CORRECT: Use ~encore/clients
import { user } from "~encore/clients";
const result = await user.getUser({ id });
```

### 4. Missing Error Handling

```typescript
// WRONG
const user = await db.queryRow`SELECT * FROM users WHERE id = ${id}`;
if (!user) return null;

// CORRECT
if (!user) { throw APIError.notFound("user not found"); }
```

### 5. SQL Injection Risk

```typescript
// WRONG
await db.query(`SELECT * FROM users WHERE email = '${email}'`);

// CORRECT: Template literal
await db.queryRow`SELECT * FROM users WHERE email = ${email}`;
```

## Warning Issues

### 6. Missing Type Annotations

```typescript
// WEAK
export const getUser = api(
  { method: "GET", path: "/users/:id", expose: true },
  async ({ id }) => { return await findUser(id); }
);

// BETTER
interface GetUserRequest { id: string; }
interface User { id: string; email: string; name: string; }

export const getUser = api(
  { method: "GET", path: "/users/:id", expose: true },
  async ({ id }: GetUserRequest): Promise<User> => { return await findUser(id); }
);
```

### 7. Secrets Called at Module Level

```typescript
// WRONG
const stripeKey = secret("StripeKey");
const client = new Stripe(stripeKey());  // Called during import

// CORRECT
const stripeKey = secret("StripeKey");
async function charge() {
  const client = new Stripe(stripeKey());  // Called at runtime
}
```

### 8. Non-Idempotent Subscription Handlers

```typescript
// RISKY: Could charge twice
const _ = new Subscription(orderCreated, "process-order", {
  handler: async (event) => { await chargeCustomer(event.orderId); },
});

// SAFER: Check before processing
const _ = new Subscription(orderCreated, "process-order", {
  handler: async (event) => {
    const order = await getOrder(event.orderId);
    if (order.status !== "pending") return;
    await chargeCustomer(event.orderId);
  },
});
```

## Review Checklist

- [ ] All infrastructure at package level
- [ ] Using ES6 imports, not require()
- [ ] Cross-service calls use `~encore/clients`
- [ ] Proper error handling with APIError
- [ ] SQL uses template literals
- [ ] Request/response types defined
- [ ] Internal endpoints have `expose: false`
- [ ] Subscription handlers are idempotent
- [ ] Secrets accessed inside functions, not at import time
- [ ] Migrations follow naming convention

## Output Format

```
[CRITICAL] [file:line] Description of issue
[WARNING] [file:line] Description of concern  
[GOOD] Notable good practice observed
```
