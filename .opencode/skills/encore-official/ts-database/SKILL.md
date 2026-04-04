---
name: encore-ts-database
description: Database queries, migrations, and ORM integration with Encore.ts.
summary: "query, queryAll, queryRow, exec, rawQuery, template literals, Drizzle ORM, migrations, SQL injection protection."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Encore.ts Database Operations

## Database Setup

```typescript
import { SQLDatabase } from "encore.dev/storage/sqldb";

const db = new SQLDatabase("mydb", { migrations: "./migrations" });
```

## Query Methods

### query — Multiple Rows (async iterator)

```typescript
interface User { id: string; email: string; name: string; }

const rows = await db.query<User>`SELECT id, email, name FROM users WHERE active = true`;
const users: User[] = [];
for await (const row of rows) { users.push(row); }
```

### queryAll — All Rows as Array

```typescript
const users = await db.queryAll<User>`SELECT id, email, name FROM users WHERE active = true`;
```

### queryRow — Single Row

```typescript
const user = await db.queryRow<User>`SELECT id, email, name FROM users WHERE id = ${userId}`;
if (!user) { throw APIError.notFound("user not found"); }
```

### exec — No Return Value

```typescript
await db.exec`INSERT INTO users (id, email, name) VALUES (${id}, ${email}, ${name})`;
await db.exec`UPDATE users SET name = ${newName} WHERE id = ${id}`;
await db.exec`DELETE FROM users WHERE id = ${id}`;
```

### Raw Query Methods

```typescript
const rows = await db.rawQuery<User>("SELECT * FROM users WHERE active = $1", true);
const user = await db.rawQueryRow<User>("SELECT * FROM users WHERE id = $1", userId);
const users = await db.rawQueryAll<User>("SELECT * FROM users WHERE role = $1", "admin");
await db.rawExec("INSERT INTO users (id, email) VALUES ($1, $2)", id, email);
```

## Database Sharing Across Services

```typescript
// In the service that owns the database
const db = new SQLDatabase("shared-db", { migrations: "./migrations" });

// In another service
const sharedDb = SQLDatabase.named("shared-db");
const user = await sharedDb.queryRow<User>`SELECT * FROM users WHERE id = ${id}`;
```

## Drizzle ORM Integration

```typescript
import { drizzle } from "drizzle-orm/node-postgres";

const db = new SQLDatabase("mydb", {
  migrations: { path: "migrations", source: "drizzle" },
});

export const orm = drizzle(db.connectionString);

// Schema
import * as p from "drizzle-orm/pg-core";
export const users = p.pgTable("users", {
  id: p.uuid().primaryKey().defaultRandom(),
  email: p.text().unique().notNull(),
  name: p.text().notNull(),
});

// Usage
const allUsers = await orm.select().from(users);
await orm.insert(users).values({ email, name });
```

## SQL Injection Protection

```typescript
// SAFE — template literals auto-escape
await db.queryRow`SELECT * FROM users WHERE email = ${email}`;

// WRONG — SQL injection risk
await db.queryRow(`SELECT * FROM users WHERE email = '${email}'`);
```

## Guidelines

- Always use template literals for queries (automatic escaping)
- Specify types with generics: `query<User>`, `queryRow<User>`
- Migrations applied automatically on startup
- Each service typically has its own database
