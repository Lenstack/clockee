---
name: encore-ts-getting-started
description: Get started with Encore.ts — create and run your first app.
summary: "Encore CLI, project structure, Service definition, first API, local dashboard, common commands."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Getting Started with Encore.ts

## Install Encore CLI

```bash
brew install encoredev/tap/encore  # macOS
curl -L https://encore.dev/install.sh | bash  # Linux/WSL
```

## Create a New App

```bash
encore app create my-app --example=ts/hello-world
```

## Project Structure

```
my-app/
├── encore.app
├── package.json
├── tsconfig.json
├── encore.service.ts
└── api.ts
```

## Define a Service

```typescript
import { Service } from "encore.dev/service";
export default new Service("my-service");
```

## Create Your First API

```typescript
import { api } from "encore.dev/api";

interface HelloResponse { message: string; }

export const hello = api(
  { method: "GET", path: "/hello", expose: true },
  async (): Promise<HelloResponse> => {
    return { message: "Hello, World!" };
  }
);
```

## Run Your App

```bash
encore run
# API at http://localhost:4000
# Dashboard at http://localhost:9400
```

## Add a Database

```typescript
import { SQLDatabase } from "encore.dev/storage/sqldb";

const db = new SQLDatabase("mydb", { migrations: "./migrations" });
```

## Next Steps

- Add more endpoints (see `encore-api` skill)
- Add authentication (see `encore-auth` skill)
- Add infrastructure (see `encore-infrastructure` skill)
