---
name: encore-ts-api
description: Create type-safe API endpoints with Encore.ts.
summary: "api() function, request/response interfaces, validation constraints, raw endpoints, static assets, APIError."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore.ts API Endpoints

## Create Endpoint

```typescript
import { api } from "encore.dev/api";

interface CreateUserRequest { email: string; name: string; }
interface CreateUserResponse { id: string; email: string; name: string; }

export const createUser = api(
  { method: "POST", path: "/users", expose: true },
  async (req: CreateUserRequest): Promise<CreateUserResponse> => {
    // Implementation
  }
);
```

## API Options

| Option | Type | Description |
|--------|------|-------------|
| `method` | string | GET, POST, PUT, PATCH, DELETE |
| `path` | string | URL path, supports `:param` and `*wildcard` |
| `expose` | boolean | If true, accessible from outside |
| `auth` | boolean | Requires authentication |
| `sensitive` | boolean | Redacts payloads from traces |

## Request Validation

```typescript
import { Min, Max, MinLen, MaxLen, IsEmail, IsURL } from "encore.dev/validate";

interface CreateUserRequest {
  email: string & IsEmail;
  username: string & MinLen<3> & MaxLen<20>;
  age: number & Min<13> & Max<120>;
}
```

## Custom HTTP Status Codes

```typescript
import { api, HttpStatus } from "encore.dev/api";

interface CreateResponse { id: string; status: HttpStatus; }

export const create = api(
  { method: "POST", path: "/items", expose: true },
  async (req): Promise<CreateResponse> => {
    return { id: item.id, status: HttpStatus.Created };
  }
);
```

## Parameter Types

```typescript
import { Query, Header, Cookie } from "encore.dev/api";

interface ListUsersRequest {
  limit?: Query<number>;
  offset?: Query<number>;
}

interface WebhookRequest {
  signature: Header<"X-Webhook-Signature">;
  payload: string;
}

interface SessionRequest {
  session?: Cookie<"session">;
}
```

## Raw Endpoints

```typescript
export const stripeWebhook = api.raw(
  { expose: true, path: "/webhooks/stripe", method: "POST" },
  async (req, res) => {
    res.writeHead(200);
    res.end();
  }
);
```

## Error Handling

```typescript
import { APIError, ErrCode } from "encore.dev/api";

throw new APIError(ErrCode.NotFound, "user not found");
throw APIError.notFound("user not found");
throw APIError.invalidArgument("email is required");
```

## Static Assets

```typescript
// Serve files from ./assets under /static/*
export const assets = api.static(
  { expose: true, path: "/static/*path", dir: "./assets" }
);

// SPA fallback routing
export const frontend = api.static(
  { expose: true, path: "/!path", dir: "./dist" }
);
```

## Guidelines

- Always use `import` not `require`
- Define explicit interfaces for type safety
- Use `expose: true` only for public endpoints
- Throw `APIError` instead of returning error objects
- Use validation constraints for user input
