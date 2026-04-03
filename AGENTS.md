# Production Rules – Go + Encore + React + shadcn (v2, 2026)

## Full Pipeline (every feature – no exceptions)

```
[User Request]
      │
      ▼
  planner              ← decompose, acceptance criteria, edge cases
      │
      ▼
  architect            ← ADR, data model, API contract
      │
      ▼
  risk-analyst         ← devil's advocate: expose design flaws BEFORE code
      │ (BLOCKER → back to architect / WARNING → proceed with notes)
      ▼
  tester [TDD Phase 1] ← write FAILING tests as implementation contract
      │
      ├──► go-encore-backend       (reads failing tests → makes them PASS)
      └──► react-shadcn-frontend   (reads contract + Encore-generated types)
                │
                ▼
  tester [TDD Phase 2] ← execute tests with bash, verify GREEN
      │ (RED → self-healing: back to implementation, max 2 retries)
      ▼
 ┌────────────────────────────────────────┐
 │  PARALLEL QUALITY GATES (ALL must pass) │
 │  code-reviewer   – quality scorecard   │
 │  security-auditor – red team + bash    │
 │  performance-analyst – DB + bundle     │
 └────────────────────────────────────────┘
      │ (FAIL → self-healing: back to implementation, max 2 retries)
      ▼
  cleaner [hidden]     ← gofmt, eslint --fix, remove debug logs
      │
      ▼
  orchestrator DoD     ← validates 10-item Definition of Done checklist
      │ (FAIL → escalate to user with specific gap)
      ▼
  deployer             ← deploy checklist + rollback plan
      │
      ▼
  documentation        ← ADR finalise, README, CHANGELOG
      │
      ▼
  reflector            ← Auto-Memory: writes to all memory namespaces
      │
      ▼
  [dreamer]            ← Auto-Dream: synthesises after ≥3 reflector sessions
```

## Self-Healing Protocol
- When a gate fails, the orchestrator captures the FULL structured error output
- Routes it back to the implementing agent with: "FIX REQUIRED – Gate: X – Errors: Y"
- Max 2 retries per failure. After 2 failures → escalate to user
- The implementing agent MUST address every specific error listed, not rewrite from scratch

## TDD Protocol
- Phase 1: tester writes failing test files BEFORE implementation begins
- Implementation agent reads test files as a binding contract
- Phase 2: tester runs `encore test ./...` and `npm run test` with bash
- GREEN required before quality gates begin

## Contract Validation Protocol
- Frontend agent MUST run `encore gen client typescript --output=lib/api/client.ts`
- If the file doesn't exist → STOP and request backend to be deployed first
- NEVER invent TypeScript interfaces — always use generated types

## Auto-Memory Protocol
Every agent appends a structured JSON entry to its memory file before finishing.
Memory namespaces: episodic / semantic / procedural / dream / index (keyword index)

## Auto-Dream Protocol
Dreamer triggers when counter.json.reflections_since_last_dream ≥ 3.
Synthesises all memory → promoted patterns, anti-patterns, knowledge gaps.

## Definition of Done (10 items — orchestrator validates ALL)
1. No `console.log` or `fmt.Println` in committed files (grep verified)
2. No hardcoded secrets (grep for common patterns verified)
3. All DB migrations are additive — no DROP/RENAME columns
4. All new public Go functions have a corresponding test
5. All acceptance criteria from planner are explicitly addressed
6. `encore build` passes without errors
7. `npm run build` passes without type errors
8. ADR created or updated for this feature
9. CHANGELOG.md updated
10. No TODO comments without an associated ticket number

## Non-negotiable Rules
- No hardcoded model names, API keys, or secrets anywhere
- All Encore resources declared as Go code — no raw SQL outside migrations
- shadcn/ui only — no raw `<button>`, `<input>`, `<select>` HTML elements
- Reflector runs after EVERY task, no exceptions
