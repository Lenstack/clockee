---
name: contract-validation
description: Frontend/backend type contract validation via Encore-generated client
compatibility: opencode
metadata:
  audience: frontend-developers
  workflow: full-stack
  tags: [contract, types, encore, typescript, sync]
---

# Contract Validation Skill (⑧ Improvement)

## The Rule
The frontend NEVER defines types for backend data shapes. Period.
All request/response types come from the Encore-generated TypeScript client.

## How to Generate the Client

```bash
encore gen client typescript --output=lib/api/client.ts --env=local
wc -l lib/api/client.ts
```

## Import Pattern
```typescript
// ✅ Always import from generated client
import type {
    Resource,
    CreateResourceRequest,
    ListResourcesResponse,
} from "@/lib/api/client"

// ❌ Never define these yourself
// interface Resource { ... }  // FORBIDDEN

// ✅ Use satisfies to link Zod schema to generated type
const schema = z.object({
    name: z.string().min(1).max(100),
}) satisfies z.ZodType<CreateResourceRequest>
```

## When the Client is Missing
If `lib/api/client.ts` does not exist:
1. The backend has not been deployed/started yet
2. Run `encore run` first, then `encore gen client typescript …`
3. Report to orchestrator: "Contract validation blocked: backend not running"
4. DO NOT proceed with invented types

## Keeping the Client in Sync
- Re-run `encore gen client …` after ANY backend endpoint change
- Add to package.json scripts: `"gen:client": "encore gen client typescript --output=lib/api/client.ts --env=local"`
