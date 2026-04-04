---
name: encore-ts-frontend
description: Connect React/Next.js apps to Encore.ts backends.
summary: "encore gen client, typed client usage, TanStack Query integration, CORS config, auth from frontend."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Frontend Integration with Encore

## Generate TypeScript Client

```bash
encore gen client --output=./frontend/src/client.ts --env=local
encore gen client --output=./frontend/src/client.ts --env=staging
```

## Using the Generated Client

```typescript
import Client from "./client";

const client = new Client("http://localhost:4000");

const user = await client.user.getUser({ id: "123" });
const newUser = await client.user.createUser({ email: "new@example.com", name: "New User" });
```

## React with TanStack Query

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Client from "../client";

const client = new Client(import.meta.env.VITE_API_URL);

export function UserProfile({ userId }: { userId: string }) {
  const { data: user, isLoading, error } = useQuery({
    queryKey: ["user", userId],
    queryFn: () => client.user.getUser({ id: userId }),
  });

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;
  return <div>{user.name}</div>;
}

export function CreateUserForm() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (data) => client.user.createUser(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);
      mutation.mutate({
        email: formData.get("email") as string,
        name: formData.get("name") as string,
      });
    }}>
      <input name="email" type="email" required />
      <input name="name" required />
      <button type="submit" disabled={mutation.isPending}>Create</button>
    </form>
  );
}
```

## CORS Configuration

```json
{
    "id": "my-app",
    "global_cors": {
        "allow_origins_with_credentials": [
            "http://localhost:3000",
            "https://myapp.com"
        ]
    }
}
```

## Authentication from Frontend

```typescript
// Token-based auth
const response = await fetch("http://localhost:4000/profile", {
  headers: { "Authorization": `Bearer ${token}` },
});

// Cookie-based auth
const response = await fetch("http://localhost:4000/profile", {
  credentials: "include",
});
```

## Guidelines

- Use `encore gen client` for typed API clients
- Regenerate client when API changes
- Configure CORS in `encore.app` for production domains
- Use environment variables for API URLs
- Include `Authorization` header for token-based auth
- Use `credentials: "include"` for cookie-based auth
