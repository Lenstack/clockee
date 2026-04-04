---
name: common-prod-rules
summary: "Core production rules: no hardcoded secrets, no debug logs, all migrations additive, TDD required."
token_hint: full
compatibility: opencode
---

# Common Production Rules — Clockee

## Absolute Rules (Never Violate)

1. **No `console.log` / `fmt.Println`** in production files. Use `rlog` (Encore structured logging) for Go, proper error boundaries for React.
2. **No hardcoded secrets** — API keys, passwords, tokens. Use Encore secrets (`encore secret set`) or encrypted storage (JWE).
3. **All DB migrations additive** — no `DROP COLUMN`, `RENAME COLUMN`, `DROP TABLE`. Use `// +migrate` comments.
4. **TDD required** — write failing tests first, then implementation. `encore test ./...` and `npm run test` must be GREEN.
5. **No TODO without ticket number** — `TODO(#123)` is acceptable, bare `TODO` is not.
6. **shadcn/ui only** — no raw `<input>`, `<button>`, `<select>` elements. Use shadcn components exclusively.
7. **Encore-generated types only** — never invent TypeScript interfaces. Run `encore gen client` for frontend types.

## Go-Specific Rules

- All public functions must have tests
- Use `errs` package for all error returns — never `fmt.Errorf` for API errors
- Validate all input with `go-playground/validator` via `shared.Validate()`
- Use `shared.PageRequest`/`PageResponse` for all list endpoints
- Declare all Encore resources (DB, pubsub, cache) as package-level Go variables

## React-Specific Rules

- Three-state data views: loading → error → data (never skip loading state)
- Use `@tanstack/react-query` for all server state
- Use nanostores only for client-side global state (auth, sidebar, theme)
- All forms use `react-hook-form` + `zod` + shadcn `Field` components
- Dark mode via `next-themes` — never hardcode colors, use CSS variables

## Migration Rules

- Migration files: `1_<service>.up.sql` (first migration), `2_<description>.up.sql` (subsequent)
- Always include `IF NOT EXISTS` for tables, `IF NOT EXISTS` for indexes
- Add `created_at TIMESTAMPTZ DEFAULT NOW()` and `updated_at TIMESTAMPTZ DEFAULT NOW()` to all tables
- Use `uuid_generate_v4()` for primary keys
- Add comments to every column: `COMMENT ON COLUMN table.col IS 'description'`

## DoD Checklist (10 items)

1. No `console.log` / `fmt.Println` (grep verified)
2. No hardcoded secrets (grep verified)
3. All migrations additive (grep verified)
4. All new public Go functions have tests
5. All planner acceptance criteria addressed
6. ADR created or updated
7. CHANGELOG.md updated
8. No TODO without ticket number
9. `encore build` passes
10. `npm run build` passes
