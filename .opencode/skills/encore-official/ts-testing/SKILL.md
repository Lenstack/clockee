---
name: encore-ts-testing
description: Test APIs and services with Vitest in Encore.ts.
summary: "Vitest setup, encore test, database isolation, pub/sub testing, mocking external services, VS Code integration."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Testing Encore.ts Applications

## Setup Vitest

```bash
npm install -D vitest
```

```json
{ "scripts": { "test": "vitest" } }
```

## Run Tests

```bash
encore test    # Recommended — sets up infrastructure
npm test       # Direct Vitest
```

## Test an API Endpoint

```typescript
import { describe, it, expect } from "vitest";
import { hello } from "./api";

describe("hello endpoint", () => {
  it("returns a greeting", async () => {
    const response = await hello();
    expect(response.message).toBe("Hello, World!");
  });
});
```

## Test Database Operations

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { createUser, getUser, db } from "./user";

describe("user operations", () => {
  beforeEach(async () => {
    await db.exec`DELETE FROM users`;
  });

  it("creates and retrieves a user", async () => {
    const created = await createUser({ email: "test@example.com", name: "Test" });
    const retrieved = await getUser({ id: created.id });
    expect(retrieved.email).toBe("test@example.com");
  });
});
```

## Test Error Cases

```typescript
import { APIError } from "encore.dev/api";

it("throws NotFound for missing user", async () => {
  await expect(getUser({ id: "nonexistent" }))
    .rejects.toThrow("user not found");
});
```

## Test Pub/Sub

```typescript
it("publishes order created event", async () => {
  const messageId = await orderCreated.publish({
    orderId: "order-123", userId: "user-456", total: 9999,
  });
  expect(messageId).toBeDefined();
});
```

## Mocking External Services

```typescript
vi.mock("./external-email-client", () => ({
  send: vi.fn().mockResolvedValue({ success: true }),
}));
```

## Vite Config for Tests

```typescript
import { defineConfig } from "vite";
import path from "path";

export default defineConfig({
  resolve: { alias: { "~encore": path.resolve(__dirname, "./encore.gen") } },
  test: {
    globals: true,
    environment: "node",
    include: ["**/*.test.ts"],
    fileParallelism: false,  // Disable for VS Code
  },
});
```

## Guidelines

- Use `encore test` for infrastructure setup
- Each test file gets isolated database transaction
- Mock external dependencies, not Encore infrastructure
- Service-to-service calls work normally in tests
