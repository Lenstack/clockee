---
name: contract-validation
summary: "Encore client gen, TypeScript type sync, API drift detection, contract testing."
token_hint: full
compatibility: opencode
---

# Contract Validation — Clockee

## Encore Client Generation

```bash
# Local development
encore gen client clockee-3m52 --output=./src/generated/client.ts --env=local

# Staging
encore gen client clockee-3m52 --output=./src/generated/client.ts --env=staging

# NPM scripts (preferred)
npm run generate-client:local
npm run generate-client:staging
```

## Contract Validation Rules

1. **Never invent TypeScript interfaces** — always use `encore gen client` output
2. **Generated file is source of truth** — `src/generated/client.ts` is auto-generated, never edit manually
3. **Backend changes require regeneration** — any change to Encore endpoint signatures requires client regen
4. **Frontend build fails if contract broken** — TypeScript compilation catches type mismatches

## API Drift Detection

```bash
# Check if backend changed since last client gen
git diff --name-only HEAD~1..HEAD -- server/ | grep -q "\.go$" && echo "REGEN NEEDED"

# Verify generated client matches backend
encore gen client clockee-3m52 --env=local | diff - src/generated/client.ts
```

## Frontend API Client Pattern

```typescript
// lib/api.ts — factory with auth + auto-refresh
import { createServerApi } from "./lib/api";

// Public endpoint (no auth)
const publicApi = await createServerApi("public");
const result = await publicApi.authentication.SignUp({ name, email, password });

// Private endpoint (auto-refreshes token if expired)
const privateApi = await createServerApi("private");
const services = await privateApi.scheduling.GetServices({ page: 1, limit: 20 });
```

## React Query Integration Pattern

```typescript
// Query — server state
export function useGetServices(search?: string) {
  return useQuery({
    queryKey: ["services", search],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.scheduling.GetServices({ page: 1, limit: 20, search });
    },
  });
}

// Mutation — state changes
export function useCreateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateServiceRequest) => {
      const api = await createServerApi("private");
      return api.scheduling.CreateService(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}
```

## Backend Contract Rules

- Request DTOs in `shared/dto/` — one file per endpoint operation
- Response DTOs in `shared/dto/` — one file per endpoint operation
- Entity structs in `shared/entities/` — domain models, not API shapes
- DTOs validate with `go-playground/validator` tags
- Entity structs map to DB columns with `db` tags
