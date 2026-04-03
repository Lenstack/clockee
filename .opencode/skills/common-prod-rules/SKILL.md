---
name: common-prod-rules
description: Universal production rules for all agents – includes Tier-3 heuristics header
compatibility: opencode
metadata:
  audience: all
  workflow: all
  tags: [production, quality, standards, dod]
---

# Common Production Rules (v3)

## Definition of Done (DoD) — 10 items
Orchestrator validates ALL before calling deployer:
1. Zero `console.log` / `fmt.Println` in production files
2. Zero hardcoded secrets
3. All DB migrations additive (no DROP/RENAME)
4. All new public Go functions have tests
5. All acceptance criteria in planner are addressed
6. ADR created or updated
7. CHANGELOG updated
8. Zero TODOs without ticket numbers
9. `encore build` passes
10. `npm run build` passes

## Code Quality
- No magic numbers → typed constants
- Functions: Go ≤50 lines, React ≤80 lines
- All exported Go functions have doc comments

## Git Hygiene
- Conventional Commits enforced by commitlint
- No direct commits to main
- Branch: feat/, fix/, chore/, docs/

## Tier-3 Heuristics (Hard-Learned Rules)
(Auto-injected by Orchestrator from .opencode/memory/heuristics/rules.json)
See orchestrator.md for injection mechanism.
