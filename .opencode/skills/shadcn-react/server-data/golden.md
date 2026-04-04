---
name: shadcn-react-server-data
summary: "Server state patterns — React Query hooks, SSE integration, mutation patterns with Clockee API."
token_hint: full
---

# Golden Template — Server Data (React Query + Encore API)

## Query Hook Pattern

```typescript
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

// Single resource query
export function useGetService(id: string) {
  return useQuery({
    queryKey: ["service", id],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.scheduling.GetService({ id });
    },
    enabled: !!id,
  });
}

// Paginated list query
export function useGetServices(page = 1, limit = 20, search?: string) {
  return useQuery({
    queryKey: ["services", page, limit, search],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.scheduling.GetServices({ page, limit, search });
    },
  });
}

// Infinite query
export function useInfiniteGetServices(search?: string) {
  return useInfiniteQuery({
    queryKey: ["services", search],
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");
      return api.scheduling.GetServices({ page: pageParam, limit: 20, search });
    },
    getNextPageParam: (lastPage) => {
      if (!lastPage.has_more) return undefined;
      return lastPage.page + 1;
    },
    initialPageParam: 1,
  });
}
```

## Mutation Hook Pattern

```typescript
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

export function useUpdateService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: UpdateServiceRequest & { id: string }) => {
      const api = await createServerApi("private");
      return api.scheduling.UpdateService({ id, ...data });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["service", variables.id] });
    },
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const api = await createServerApi("private");
      return api.scheduling.DeleteService({ id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}
```

## SSE Hook Pattern

```typescript
import { useSSEQuery } from "@/hooks/use-sse";

export function useNotificationStream() {
  return useSSEQuery({
    url: "/sse/notifications",
    queryKey: ["notifications"],
    mode: "append", // append | prepend | replace
    enabled: true,
  });
}
```

## API Client Factory

```typescript
// lib/api.ts
import { Client } from "@/generated/client";
import { $auth, setAuth, clearAuth } from "@/stores/(auth)/auth";

export async function createServerApi(mode: "public" | "private"): Promise<Client> {
  if (mode === "public") {
    return new Client(window.ENV.ENCORE_API_URL);
  }

  const auth = $auth.get();
  if (!auth?.accessToken) {
    throw new Error("Not authenticated");
  }

  // Check if token is expired (with 30s buffer)
  const isExpired = Date.now() >= (auth.expiresAt - 30_000);
  if (isExpired) {
    // Refresh token
    const publicApi = new Client(window.ENV.ENCORE_API_URL);
    const refreshed = await publicApi.authentication.RefreshToken({
      refreshToken: auth.refreshToken,
    });
    setAuth({
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresAt: refreshed.expires_at,
    });
  }

  const currentAuth = $auth.get();
  return new Client(window.ENV.ENCORE_API_URL, {
    headers: { Authorization: `Bearer ${currentAuth!.accessToken}` },
  });
}
```

## Server Data Rules

1. **`createServerApi("private")`** — always for authenticated endpoints
2. **`createServerApi("public")`** — for sign-in, sign-up, webhooks
3. **Query keys** — use array format: `["resource", id]` or `["resources", search]`
4. **Invalidate on mutation** — `queryClient.invalidateQueries({ queryKey: ["resource"] })`
5. **SSE mode** — `append` for notifications, `prepend` for chat, `replace` for status
6. **Token refresh** — handled automatically by `createServerApi("private")`
7. **Deduplicate refreshes** — shared `Promise` prevents concurrent refresh calls
