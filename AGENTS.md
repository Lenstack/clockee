# AGENTS.md - Clockee Development Guidelines

This is a monorepo with:
- **Server**: Go backend using [Encore Framework](https://encore.dev/)
- **Client**: TypeScript/React frontend using Vite with Tailwind CSS v4

---

## Build/Lint/Test Commands

### Client (TypeScript/React)

```bash
cd client

# Development
bun run dev                 # Start Vite dev server

# Production
bun run build               # TypeScript compile + Vite build
bun run preview             # Preview production build

# Linting
bun run lint                # Run ESLint (uses flat config in eslint.config.js)

# Code generation (requires Encore CLI)
bun run generate-client:local   # Generate client from local Encore app
bun run generate-client:staging # Generate client from staging environment
```

### Server (Go/Encore)

```bash
cd server  # or run from root - Encore auto-discovers services

# Development
encore run                     # Run the Encore app locally

# Testing (all accepts go test flags)
encore test                    # Run all tests
encore test ./...              # Run all tests with verbose output
encore test -run TestName      # Run single test by name
encore test -v ./...            # Run all tests with verbose output

# Code quality
encore check                   # Check for compile-time errors

# Database
encore db migrate              # Run database migrations
encore db test                 # Test database setup

# Production
encore build                   # Build for deployment
```

---

## Project Structure

```
clockee/
├── server/                    # Go backend (Encore)
│   └── server/
│       ├── agents/            # AI agent endpoints
│       ├── authentication/    # Auth endpoints
│       ├── integrations/      # Third-party integrations
│       ├── invoicing/         # Invoice management
│       ├── messaging/         # Messaging (email/SMS/etc)
│       ├── notifications/     # Notification handling
│       ├── payments/          # Stripe integration
│       ├── reviews/           # Review endpoints
│       ├── scheduling/        # Booking/appointment logic
│       ├── shared/           # Shared utilities
│       │   ├── dto/           # Data transfer objects
│       │   ├── entities/      # Database entities
│       │   ├── events/        # Event definitions
│       │   └── topics/        # Pub/sub topics
│       ├── subscriptions/     # Subscription management
│       └── usage/             # Usage tracking
│
├── client/                    # React frontend
│   └── src/
│       ├── components/       # React components
│       │   ├── ui/            # Radix UI primitives + Tailwind
│       │   └── calendar/      # Calendar-specific components
│       ├── constants/         # App constants
│       ├── containers/        # Page containers
│       ├── contexts/          # React contexts
│       ├── forms/             # Form components (react-hook-form)
│       ├── generated/         # Auto-generated API client
│       ├── helpers/           # Utility functions + guards
│       │   └── guards/        # Route protection components
│       ├── hooks/             # Custom React hooks
│       ├── layouts/           # Layout components
│       ├── lib/               # Core utilities (cn(), etc)
│       ├── pages/             # Page components
│       │   ├── (auth)/        # Auth pages
│       │   ├── (protected)/   # Protected routes
│       │   └── (public)/      # Public pages
│       ├── stores/            # Nanostores state
│       └── styles/            # Global styles
│
├── .encore/                   # Encore infrastructure config
├── encore.app                 # Encore app ID
└── go.mod                     # Go dependencies
```

---

## Code Style Guidelines

### Go (Server)

#### Formatting
- Use `gofmt` for formatting (standard Go style)
- 4-space indentation
- Max line length: 120 characters (soft guideline)

#### Naming Conventions
```go
// Structs: PascalCase
type User struct { ... }

// Fields: PascalCase (exported), camelCase (unexported)
type User struct {
    ID        string     // exported
    email     string     // unexported (but use tags for DB columns)
    CreatedAt *time.Time
}

// Functions in same package: PascalCase (exported), camelCase (unexported)
func ValidateStruct(req any) error { ... }
func validateInput(input string) bool { ... }

// Database operations use snake_case via Encore tags
type User struct {
    EmailVerified bool `json:"email_verified"encore:"column=email_verified"`
}
```

#### Import Organization
```go
import (
    "context"
    "encoding/json"
    "errors"
    "fmt"
    "strings"
    "time"

    "encore.app/server/shared"
    "encore.app/server/shared/dto"
    "encore.dev"
    "encore.dev/beta/auth"
    "github.com/google/uuid"
)
```
Order: stdlib -> encore -> external

#### Error Handling
```go
// Prefer fmt.Errorf with %w for wrapping
if err != nil {
    return nil, fmt.Errorf("failed to fetch user: %w", err)
}

// Use errors.New for simple messages
if count > 0 {
    return nil, errors.New("email already exists")
}

// Use errs.Error from encore.dev for HTTP errors
return nil, &errs.Error{
    Code:    errs.Unauthenticated,
    Message: "unauthenticated",
}

// Check for specific errors with errors.Is
if errors.Is(err, sqldb.ErrNoRows) {
    return nil, errors.New("user not found")
}
```

#### Database Transactions
```go
tx, err := databaseManager.Begin(ctx)
if err != nil {
    return nil, fmt.Errorf("failed to begin transaction: %w", err)
}
defer tx.Rollback()

// ... do work ...

if err := tx.Commit(); err != nil {
    return nil, fmt.Errorf("failed to commit transaction: %w", err)
}
```

#### Encore API Annotations
```go
// encore:api public method=POST path=/auth/sign_up
func SignUp(ctx context.Context, req *dto.SignUpRequest) (*dto.SignUpResponse, error)

// encore:api auth method=GET path=/users/me
func GetCurrentUser(ctx context.Context) (*dto.UserResponse, error)

// encore:authhandler
func AuthHandler(ctx context.Context, token string) (auth.UID, error)

// encore:middleware target=all
func RateLimitMiddleware(req middleware.Request, next middleware.Next) middleware.Response
```

#### Logging
```go
// Use rlog for structured logging
rlog.Info("user created", "user_id", userID, "email", email)
rlog.Error("failed to send email", "error", err)
```

---

### TypeScript/React (Client)

#### Formatting
- Uses ESLint flat config with typescript-eslint
- 2-space indentation
- Single quotes for strings
- Semicolons at end of statements

#### File Naming
```
Components:     PascalCase.tsx (Button.tsx, AppHeader.tsx)
Hooks:          camelCase.ts (useAuth.ts, usePermissions.ts)
Stores:         camelCase.ts with $ prefix ($auth.ts)
Utils:          camelCase.ts (cn.ts, formatDate.ts)
Constants:      SCREAMING_SNAKE_CASE.ts or PascalCase.ts
Pages:          PascalCase.tsx (Dashboard.tsx)
```

#### Naming Conventions
```typescript
// Components: PascalCase
const AppHeader = () => { ... }

// Hooks: camelCase with 'use' prefix
const useAuth = () => { ... }

// Stores (nanostores): camelCase with $ prefix
export const $isAuthenticated = atom(false)

// Props interfaces: PascalCase with Props suffix
interface ButtonProps {
  variant?: 'default' | 'destructive'
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
}

// CSS classes: Tailwind utility classes
<div className="flex items-center justify-between px-4 py-2" />

// Event handlers: camelCase with 'handle' prefix
const handleClick = () => { ... }
const handleSubmit = (e: FormEvent) => { ... }
```

#### Import Organization
```typescript
// External libraries
import { useState, useEffect } from "react"
import { useStore } from "@nanostores/react"
import { clsx } from "clsx"

// Internal - path aliases first (@/)
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { $user } from "@/stores/user"

// Types
import type { User, Session } from "@/types"
```

#### Path Aliases
```typescript
// @/ maps to client/src/
import { Button } from "@/components/ui/button"
import { useAuth } from "@/hooks/useAuth"
```

#### Component Patterns
```typescript
// Simple functional components
export const AppLogo = () => {
  return (
    <div className="flex items-center">
      <LogoIcon className="h-6 w-6" />
      <span>Clockee</span>
    </div>
  )
}

// Components with props use interfaces
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

export const Button = ({ 
  variant = 'default', 
  size = 'md', 
  className, 
  ...props 
}: ButtonProps) => {
  return (
    <button 
      className={cn(styles.base, styles[variant], className)}
      {...props}
    />
  )
}

// Guard components (route protection)
export const ProtectedRouteGuard = () => {
  const isAuthenticated = useStore($isAuthenticated)

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" replace />
  }

  return <Outlet />
}
```

#### Styling
- Use Tailwind CSS v4 utility classes
- Use `cn()` utility from `@/lib/utils` for conditional classes
- Use Radix UI primitives for accessible components
- Component variants via `class-variance-authority` (cva)

```typescript
import { cva } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        outline: "border bg-background",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)
```

#### State Management (Nanostores)
```typescript
// Define store
import { atom } from "nanostores"

export const $user = atom<User | null>(null)
export const $isAuthenticated = computed($user, (user) => user !== null)

// Use in components
import { useStore } from "@nanostores/react"

const user = useStore($user)
```

---

## Type Generation

The client uses auto-generated types from the Encore backend:

```bash
# Regenerate client when backend API changes
bun run generate-client:local   # For local development
bun run generate-client:staging # For staging environment
```

Generated code location: `client/src/generated/client.ts`

---

## Database Conventions

- PostgreSQL with Encore managed databases
- Column names use snake_case
- Entity structs map to tables with Encore tags
- Migrations stored in `server/*/migrations/` directories

---

## Environment Setup

```bash
# Copy example secrets file
cp .secrets.local.cue.example .secrets.local.cue

# Edit with your secrets
#encore secrets set --app clockee-3m52
```

---

## Common Tasks

### Running a Single Go Test
```bash
encore test -run TestFunctionName ./...
```

### Adding a New API Endpoint
1. Create DTO in `server/shared/dto/` (e.g., `create_user.go`)
2. Create entity in `server/shared/entities/` (e.g., `user.go`)
3. Add API function with Encore annotation in appropriate service folder
4. Run `encore run` to auto-generate types
5. Update client: `bun run generate-client:local`

### Adding a New UI Component
1. Follow existing patterns in `client/src/components/ui/`
2. Use Radix UI primitives when available
3. Use Tailwind for styling
4. Export both component and variants
