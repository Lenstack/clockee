---
name: encore-ts-infrastructure
description: Declare databases, Pub/Sub, cron jobs, caching, object storage, and secrets with Encore.ts.
summary: "SQLDatabase, Topic/Subscription, CronJob, Bucket, CacheCluster keyspaces, secrets, config — all at package level."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore.ts Infrastructure Declaration

## Critical Rule

**All infrastructure must be declared at package level (top of file), not inside functions.**

## Databases (PostgreSQL)

```typescript
import { SQLDatabase } from "encore.dev/storage/sqldb";

const db = new SQLDatabase("mydb", { migrations: "./migrations" });
```

## Pub/Sub

```typescript
import { Topic, Subscription, Attribute } from "encore.dev/pubsub";

interface OrderCreatedEvent {
  orderId: string;
  userId: string;
  total: number;
}

export const orderCreated = new Topic<OrderCreatedEvent>("order-created", {
  deliveryGuarantee: "at-least-once",
});

await orderCreated.publish({ orderId: "123", userId: "user-456", total: 99.99 });

const _ = new Subscription(orderCreated, "send-confirmation-email", {
  handler: async (event) => { await sendEmail(event.userId, event.orderId); },
});
```

### Ordered Topics

```typescript
interface CartEvent {
  cartId: Attribute<string>;
  userId: string;
  action: "add" | "remove";
}

export const cartEvents = new Topic<CartEvent>("cart-events", {
  deliveryGuarantee: "at-least-once",
  orderingAttribute: "cartId",
});
```

## Cron Jobs

```typescript
import { CronJob } from "encore.dev/cron";

export const cleanupExpiredSessions = api(
  { expose: false },
  async (): Promise<void> => { /* Cleanup logic */ }
);

const _ = new CronJob("cleanup-sessions", {
  title: "Clean up expired sessions",
  schedule: "0 * * * *",
  endpoint: cleanupExpiredSessions,
});
```

## Object Storage

```typescript
import { Bucket } from "encore.dev/storage/objects";

export const uploads = new Bucket("user-uploads", {});
export const publicAssets = new Bucket("public-assets", { public: true });

// Operations
await uploads.upload("file.jpg", buffer, { contentType: "image/jpeg" });
const data = await uploads.download("file.jpg");
const exists = await uploads.exists("file.jpg");
const url = publicAssets.publicUrl("image.jpg");
```

## Caching (Redis)

```typescript
import { CacheCluster, StringKeyspace, IntKeyspace, StructKeyspace, expireIn } from "encore.dev/storage/cache";

const cluster = new CacheCluster("my-cache", { evictionPolicy: "allkeys-lru" });

const tokens = new StringKeyspace<{ tokenId: string }>(cluster, {
  keyPattern: "token/:tokenId",
  defaultExpiry: expireIn(3600 * 1000),
});

await tokens.set({ tokenId: "abc" }, "value");
const val = await tokens.get({ tokenId: "abc" });

const counters = new IntKeyspace<{ userId: string }>(cluster, {
  keyPattern: "requests/:userId",
  defaultExpiry: expireIn(10 * 1000),
});

const count = await counters.increment({ userId: "user123" }, 1);
```

## Secrets

```typescript
import { secret } from "encore.dev/config";

const stripeKey = secret("StripeSecretKey");

// Usage — call as function inside runtime code
async function charge() {
  const key = stripeKey();
}
```

## Guidelines

- Infrastructure declarations MUST be at package level
- Subscription handlers must be idempotent
- Secrets accessed by calling as function — NOT at module level
- Cron endpoints should be `expose: false`
