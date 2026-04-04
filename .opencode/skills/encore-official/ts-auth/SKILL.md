---
name: encore-ts-auth
description: Implement authentication with auth handlers and gateways in Encore.ts.
summary: "authHandler, Gateway, getAuthData, JWT validation, cookie auth, service-to-service auth propagation, Vitest mocking."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore.ts Authentication

## Create an Auth Handler

```typescript
import { Header, Gateway } from "encore.dev/api";
import { authHandler } from "encore.dev/auth";

interface AuthParams {
  authorization: Header<"Authorization">;
}

interface AuthData {
  userID: string;
  email: string;
  role: "admin" | "user";
}

export const auth = authHandler<AuthParams, AuthData>(
  async (params) => {
    const token = params.authorization.replace("Bearer ", "");
    const payload = await verifyToken(token);
    if (!payload) {
      throw APIError.unauthenticated("invalid token");
    }
    return { userID: payload.sub, email: payload.email, role: payload.role };
  }
);

export const gateway = new Gateway({ authHandler: auth });
```

## Protect Endpoints

```typescript
export const getProfile = api(
  { method: "GET", path: "/profile", expose: true, auth: true },
  async (): Promise<Profile> => {
    // Only authenticated users reach here
  }
);
```

## Access Auth Data

```typescript
import { getAuthData } from "~encore/auth";

export const getProfile = api(
  { method: "GET", path: "/profile", expose: true, auth: true },
  async (): Promise<Profile> => {
    const auth = getAuthData()!;
    return { userID: auth.userID, email: auth.email, role: auth.role };
  }
);
```

## Auth with Endpoints

| Endpoint Config | Request Has Auth | Result |
|-----------------|------------------|--------|
| `auth: true` | Yes | Proceeds with auth data |
| `auth: true` | No | 401 Unauthenticated |
| `auth: false` or omitted | Yes | Proceeds (auth data available) |
| `auth: false` or omitted | No | Proceeds (no auth data) |

## Service-to-Service Auth Propagation

Auth data automatically propagates to internal service calls:

```typescript
import { user } from "~encore/clients";

const orderUser = await user.getProfile(); // Auth auto-propagated
```

## JWT Token Validation

```typescript
import { jwtVerify } from "jose";
import { secret } from "encore.dev/config";

const jwtSecret = secret("JWTSecret");

async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(jwtSecret()));
    return payload;
  } catch { return null; }
}
```

## Testing with Auth

```typescript
import { vi } from "vitest";
import * as auth from "~encore/auth";

const spy = vi.spyOn(auth, "getAuthData");
spy.mockImplementation(() => ({
  userID: "test-user-123",
  email: "test@example.com",
  role: "user",
}));
```

## Guidelines

- Auth handlers must be registered with a Gateway
- Use `getAuthData()` from `~encore/auth`
- `getAuthData()` returns `null` in unauthenticated requests
- Auth data propagates automatically in service-to-service calls
- Throw `APIError.unauthenticated()` for invalid credentials
