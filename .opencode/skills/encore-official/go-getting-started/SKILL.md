---
name: encore-go-getting-started
description: Get started with Encore Go.
summary: "Encore CLI, project structure, first API, local dashboard, common commands."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Getting Started with Encore Go

## Instructions

### Install Encore CLI

```bash
# macOS
brew install encoredev/tap/encore

# Linux/WSL
curl -L https://encore.dev/install.sh | bash
```

### Create a New App

```bash
encore app create my-app --example=hello-world
```

### Project Structure

```
my-app/
├── encore.app           # App configuration
├── go.mod               # Go module
└── hello/               # A service (package with API)
    └── hello.go         # API endpoints
```

### The encore.app File

```json
{ "id": "my-app" }
```

### Create Your First API

```go
package hello

import "context"

type Response struct {
    Message string `json:"message"`
}

//encore:api public method=GET path=/hello
func Hello(ctx context.Context) (*Response, error) {
    return &Response{Message: "Hello, World!"}, nil
}
```

### Run Your App

```bash
encore run
# API available at http://localhost:4000
# Dashboard at http://localhost:9400
```

### Common CLI Commands

| Command | Description |
|---------|-------------|
| `encore run` | Start local development server |
| `encore test ./...` | Run tests |
| `encore db shell <db>` | Open psql shell to a database |
| `encore gen client` | Generate API client code |
| `encore app link` | Link to Encore Cloud app |

### Add Path Parameters

```go
type GetUserParams struct {
    ID string
}

//encore:api public method=GET path=/users/:id
func GetUser(ctx context.Context, params *GetUserParams) (*User, error) {
    return &User{ID: params.ID, Name: "John"}, nil
}
```

### Add a Database

```go
import "encore.dev/storage/sqldb"

var db = sqldb.NewDatabase("mydb", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})
```

### Next Steps

- Add more endpoints (see `encore-go-api` skill)
- Add authentication (see `encore-go-auth` skill)
- Add infrastructure (see `encore-go-infrastructure` skill)
