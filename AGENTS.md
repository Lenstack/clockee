# Production Rules – Go + Encore + React + shadcn (v3, 2026)

## Full Pipeline (every feature – no exceptions)

```
[User Request]
      │
      ▼
═══════════════════════════════════════════════════════
PHASE 0: SCAN (Background, <1 sec, ~$0.001)           ← ⓐ NEW
  • bash .opencode/discovery.sh (or check if PKG fresh)
  • Agents load project-map.json — NOT raw files
  • Tier-3 Heuristics injected into Orchestrator prompt
═══════════════════════════════════════════════════════
      │
      ▼
  planner              ← reads PKG + Tier-3 heuristics (hot-state)
      │
      ▼
  architect            ← ADR, data model, API contract (from cached schema)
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
═══════════════════════════════════════════════════════
PHASE 5: EVOLVE (Background, Post-Task)               ← ⓒ ⓓ NEW
  reflector:
    • Upsert Tier-2 Semantic facts (not append-only)
    • Gzip + archive Tier-1 Episodic logs > 7 days
    • Increment dream counter
  dreamer (if counter ≥ 3):
    • Mine Tier-1 + Tier-2 → promote to Tier-3 Heuristics
    • MUTATE skill files with new rules (edit:true)
    • De-Rating: delete heuristics with Override Rate > 30%
    • Rebuild project-map.json checksum
═══════════════════════════════════════════════════════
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

## ⓐ Auto-Discovery Protocol (Phase 0: SCAN)
- On every invocation, orchestrator checks `project-map.json` age
- If age > 5 min OR git diff shows changes → run `bash .opencode/discovery.sh`
- All planning agents read PKG summary INSTEAD of scanning raw files
- Only "dirty" domains (changed since last scan) require full file reads

## ⓑ Context Router (Micro-Skills) Protocol
- Agents NEVER load a full SKILL.md for broad topics
- Each skill directory has an `_index.md` listing available micro-skills
- Agents request ONLY the micro-skill they need (e.g., encore-go/golden)
- Orchestrator injects the specific micro-skill file, not the whole skill

## ⓒ Tiered Memory Protocol
- Tier 1 (Episodic, 7d):   raw JSONL logs — auto-deleted after 7 days
- Tier 2 (Semantic, 90d):  UPSERTED facts — never duplicated
- Tier 3 (Heuristics, ∞):  promoted from recurring patterns, injected into
                             Orchestrator system prompt automatically

## ⓓ Auto-Improvement Protocol
- Dreamer MUTATES skill files (edit:true) — not just writes reports
- Recurring error (3× across sessions) → promotes to Tier-3 hard rule
- Override Rate > 30% on any heuristic → Dreamer deletes it (De-Rating)

## Auto-Memory Protocol
Every agent appends a structured JSON entry to its memory file before finishing.
Memory namespaces: episodic / semantic / heuristics / procedural / dream / index

## Auto-Dream Protocol
Dreamer triggers when counter.json.reflections_since_last_dream ≥ 3.
Synthesises all memory → promoted patterns, anti-patterns, knowledge gaps.
Mutates skill files directly — next session benefits immediately.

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
- shadcn/ui only — no raw `<button>`, `<input>`, `<select>`, `<textarea>` HTML elements
- Reflector runs after EVERY task, no exceptions
