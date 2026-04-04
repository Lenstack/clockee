---
name: encore-migrate
description: Migrate existing backend applications to Encore. Supports any source language/framework, targeting Encore.ts or Encore Go.
summary: "4-phase migration: Discover→Plan→Migrate→Complete. Groups entities into migration units, dependency-ordered, with validation."
token_hint: full
compatibility: opencode
source: encoredev/skills
---

# Migrate to Encore

This skill guides migrating any existing backend to Encore, one migration unit at a time.

## Phase Detection

- **No `migration-plan.md`** → Start at **Phase 1: DISCOVER**
- **`migration-plan.md` exists, no `migration-plan/`** → Resume at **Phase 2: PLAN**
- **`migration-plan/` exists with pending units** → Resume at **Phase 3: MIGRATE**
- **All units migrated/skipped/manual** → **Phase 4: COMPLETE**

## Phase 1 — Discover

1. **Gather info**: Source path, local URL, target language (Encore.ts or Encore Go)
2. **Analyze source**: Inventory services, APIs, databases, pub/sub, cron, auth, secrets, tests
3. **Detect frontend**: Mark frontend dirs as out of scope. Flag framework server-side code (Next.js API routes, Remix loaders, etc.)
4. **Group into migration units**: Use heuristics — existing boundaries → URL prefixes → shared DB tables → shared types. Aim for 5-15 endpoints per unit.
5. **Present units**: Summary table with endpoint counts, DB tables, complexity (Low/Medium/High)
6. **Show code previews**: 2-3 representative before/after examples
7. **Confirm with user**: Iterate until units are correct

## Phase 2 — Plan

1. Check for existing Encore project (`encore.app` file)
2. Determine dependency order: Secrets → Databases → Auth → Leaf units → Dependent units → Pub/Sub → Cron
3. Write `migration-plan.md` summary + `migration-plan/<unit>.md` detail files
4. Propose first unit based on dependency order

## Phase 3 — Migrate (Loop)

For each unit:
1. Identify next pending unit from dependency order
2. Load unit detail file
3. For each entity:
   - **Implement**: Invoke language-specific skill (encore-go-api, encore-api, etc.)
   - **Migrate tests**: Adapt test assertions to Encore patterns
   - **Validate**: 3 layers — test pass, HTTP comparison (best-effort), evidence gate
   - **Update**: Mark entity status in detail file + summary
4. Ask "What would you like to migrate next?"

## Phase 4 — Complete

1. Present final summary from `migration-plan.md`
2. List manual validation items
3. Suggest running full test suite
4. Suggest `encore-frontend` skill to reconnect frontend
5. Suggest removing migration plan files

## Source System Protection

- **Never modify source files**
- **Never delete source files**
- **Never write to source directory**
- **Ask before any HTTP call that mutates state**

## Troubleshooting

| Problem | Resolution |
|---------|-----------|
| Import errors across services | Use `~encore/clients` (TS) or service client packages (Go) |
| Database migration fails | Encore uses PostgreSQL — adapt MySQL/SQLite syntax |
| Pub/Sub messages not received | Ensure subscription declared at package level |
| `encore run` errors on infrastructure | Move declarations to package level |
