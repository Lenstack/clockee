---
name: encore-ts-service
description: Structure and organize Encore.ts services.
summary: "encore.service.ts, service-to-service calls via ~encore/clients, middleware, when to split services."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore.ts Service Structure

## Creating a Service

```typescript
import { Service } from "encore.dev/service";
export default new Service("my-service");
```

## Minimal Service Structure

```
my-service/
├── encore.service.ts
├── api.ts
└── db.ts
```

## Service-to-Service Calls

```typescript
import { user } from "~encore/clients";

export const getOrderWithUser = api(
  { method: "GET", path: "/orders/:id", expose: true },
  async ({ id }) => {
    const order = await getOrder(id);
    const orderUser = await user.get({ id: order.userId });
    return { ...order, user: orderUser };
  }
);
```

## Middleware

```typescript
import { Service } from "encore.dev/service";
import { middleware } from "encore.dev/api";

const loggingMiddleware = middleware(
  { target: { all: true } },
  async (req, next) => {
    console.log(`Request: ${req.requestMeta?.path}`);
    return next(req);
  }
);

export default new Service("my-service", {
  middlewares: [loggingMiddleware],
});
```

### Middleware Targeting

```typescript
middleware({ target: { all: true } }, handler);       // All endpoints
middleware({ target: { auth: true } }, handler);      // Auth only
middleware({ target: { expose: true } }, handler);    // Public only
middleware({ target: { isRaw: true } }, handler);     // Raw only
middleware({ target: { tags: ["admin"] } }, handler); // Tagged
```

## When to Split Services

| Signal | Action |
|--------|--------|
| Different scaling needs | Split |
| Different deployment cycles | Split |
| Clear domain boundaries | Split |
| Shared database tables | Keep together |
| Just organizing code | Use folders, not services |

## Guidelines

- Services cannot be nested within other services
- Use `~encore/clients` for cross-service calls
- Each service can have its own database
- Don't create services just for code organization
