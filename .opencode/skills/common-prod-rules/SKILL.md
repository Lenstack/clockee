---
name: common-prod-rules
description: Universal production rules for all agents
compatibility: opencode
metadata:
  audience: all
  workflow: all
  tags: [production, quality, standards]
---

# Common Production Rules

## Code Quality
- No TODO/FIXME in merged code unless tagged with a ticket number
- No `console.log` or `fmt.Println` debug statements in commits
- All exported Go functions have doc comments
- All React components have a JSDoc description if non-trivial

## Git Hygiene
- Commits are atomic (one logical change per commit)
- Commit messages follow Conventional Commits
- No commits directly to `main`
- Branch names: `feat/`, `fix/`, `chore/`, `docs/`

## Testing Baseline
- New Go services: ≥70% test coverage on logic.go
- Bug fixes: regression test required before fix
- No flaky tests merged (if test fails intermittently → fix first)

## Security Baseline
- Zero hardcoded secrets (automated check in CI)
- All user inputs validated at the entry point
- Every DB query uses parameterised inputs

## Performance Baseline
- No unbounded queries (all list queries must paginate)
- No N+1 queries (use batch patterns from skill:database-patterns)
- Frontend initial load JS < 150 KB gzipped

