---
name: contract-validation
description: Frontend/backend type contract validation via Encore-generated client
compatibility: opencode
metadata:
  audience: frontend-developers
  workflow: full-stack
  tags: [contract, types, encore, typescript, sync]
---

# Contract Validation Skill (NEW – ⑧ Improvement)

## Problem This Prevents
Without this skill, frontend agents invent TypeScript interfaces based on memory
or assumption. The backend returns `{"created_at": "2026-01-15T10:30:00Z"}` but
the frontend types have `createdAt: string` (camelCase). This breaks at runtime,
not compile time.

## The Rule
The frontend NEVER defines types for backend data shapes. Period.
All request/response types come from the Encore-generated TypeScript client.

## How to Generate the Client

```bash
# Requires: backend must be running or at minimum compiled
# Run from project root:
encore gen client typescript --output=lib/api/client.ts --env=local

# Verify the file exists and has content
wc -l lib/api/client.ts
```

## What the Generated Client Contains
```typescript
// lib/api/client.ts (auto-generated – never edit manually)
export interface Resource {
    id: string
    owner_id: string     // Note: snake_case matches Go JSON tags
    name: string
    status: string
    created_at: string   // ISO timestamp strings
    updated_at: string
}

export interface CreateResourceRequest {
    name: string
}

export interface ListResourcesResponse {
    items: Resource[]
    next_cursor?: string
    has_more: boolean
}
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
- Add to CI: run gen:client and verify no diff (catches accidental type drift)

## CI Integration
```yaml
# .github/workflows/opencode-ci.yml (add this step)
- name: Verify API contract sync
  run: |
    encore gen client typescript --output=/tmp/client-check.ts --env=local
    diff lib/api/client.ts /tmp/client-check.ts && echo "Contract in sync ✅" \
      || (echo "Contract drift detected ❌" && exit 1)
```
