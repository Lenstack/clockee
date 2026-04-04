# Production Rules – Go + Encore + React + shadcn (v4, 2026)

## Agent Hierarchy (v4 — L1 / L2 / L3)

| Level | Purpose | Context Budget | Agents |
|-------|---------|---------------|--------|
| L1 | Task Execution — fast, focused, minimal context | ~4K tokens | go-encore-backend, react-shadcn-frontend, cleaner |
| L2 | Reasoning / Coordination — planning, validation | ~8K tokens | orchestrator, planner, architect, risk-analyst, tester, code-reviewer, security-auditor, performance-analyst, deployer, documentation |
| L3 | Meta / Learning — self-improvement, synthesis | ~12K tokens | reflector, dreamer, skill-router |

**Escalation Rule**: L1 agents escalate to L2 only on ambiguity or a blocked gate.
L2 agents escalate to L3 only for cross-session pattern synthesis.
Never escalate prematurely — each escalation adds ~2K tokens to the session budget.

## Full Pipeline (every feature – no exceptions)

```
[User Request]
      │
      ▼
══════════════════════════════════════════════════════════════════
PHASE 0: SCAN + ROUTE (Background, <2 sec)                   ← v4
  • discovery.sh checks checksum → skips scan if unchanged
  • skill-router [L3] reads PKG + domain summaries → writes task-routing.json
  • orchestrator loads task-routing.json (NOT _index.md files directly)
  • Tier-3 Heuristics injected into orchestrator context
══════════════════════════════════════════════════════════════════
      │
      ▼
  planner [L2]           ← reads PKG summary + task-routing + heuristics (HOT)
      │
      ▼
  architect [L2]         ← ADR, data model, API contract
      │
      ▼
  risk-analyst [L2]      ← devil's advocate: heuristic cross-check
      │ (BLOCKER → architect | WARNING → proceed)
      ▼
  tester [L2, TDD-1]     ← write FAILING tests as implementation contract
      │
      ├──► go-encore-backend [L1]       ← reads task-routing.json for skills
      └──► react-shadcn-frontend [L1]   ← reads task-routing.json for skills
                │
                ▼
  tester [L2, TDD-2]     ← bash execution, must be GREEN
      │ (RED → self-heal → impl agent, max 2 retries)
      ▼
 ┌──────────────────────────────────────────────────────────┐
 │  PARALLEL QUALITY GATES [L2] — all Task() in one step   │  ← v4
 │  Shared token budget: ~6K context, ~3K output total      │
 │  code-reviewer     – quality scorecard                   │
 │  security-auditor  – red team + bash                     │
 │  performance-analyst – DB + bundle                       │
 └──────────────────────────────────────────────────────────┘
      │ (FAIL → self-heal → impl agent, max 2 retries)
      ▼
  cleaner [L1, hidden]   ← gofmt, eslint --fix, debug removal
      │
      ▼
  orchestrator DoD [L2]  ← 10-item checklist validation
      │ (FAIL → escalate to user with gap)
      ▼
  deployer [L2]          ← deploy checklist + rollback plan
      │
      ▼
  documentation [L2]     ← ADR finalise, README, CHANGELOG
      │
      ▼
══════════════════════════════════════════════════════════════════
PHASE 5: EVOLVE [L3] (Background, post-task)
  reflector:
    • Upsert Tier-2 Semantic (confidence-scored, no duplicates)
    • TTL prune Tier-1 Episodic > 7 days
    • Quarantine low-confidence facts (< 0.6) to memory/quarantine/
    • Write session metrics to metrics/sessions.jsonl
    • Increment dream counter; update routing-cache with this task's routing
  dreamer (if counter ≥ 3):
    • Promote Tier-3 Heuristics from candidates (session_count ≥ 3)
    • MUTATE skill files with confirmed patterns
    • De-Rate heuristics with override_rate > 30%
    • Rebuild routing-cache confidence scores from outcome history
══════════════════════════════════════════════════════════════════
```

## v4: Token Budget Protocol
- Each agent header declares its level (l1 | l2 | l3)
- L1 agents: context ≤ 4K tokens; output ≤ 2K tokens
- L2 agents: context ≤ 8K tokens; output ≤ 4K tokens
- L3 agents: context ≤ 12K tokens; output ≤ 6K tokens
- When an agent's context approaches 80% of its budget:
  → Summarise older messages into a 200-token digest
  → Replace raw content with the digest
  → Continue with freed context
- Parallel gates share a combined 9K budget across 3 agents (3K each)

## v4: Sliding-Window Context Protocol
- Agents maintain a message window of last 12 interactions
- Interactions older than the window are compressed into a rolling summary:
  `"[SUMMARY of steps 1–N: <200 tokens>]"`
- The rolling summary is always kept; individual old messages are dropped
- This prevents context from growing unboundedly across multi-step tasks

## v4: Smart Skill Router Protocol
- skill-router runs ONCE per task in Phase 0
- It writes task-routing.json with the exact micro-skill files each agent needs
- L1/L2 implementing agents read ONLY the files listed in task-routing.json
- No agent reads _index.md during implementation (router already resolved it)
- Router checks routing-cache: if a similar task was routed with confidence ≥ 0.85,
  it reuses that routing decision without re-reasoning

## v4: Memory Confidence Scoring Protocol
- Every Tier-2 (semantic) entry carries: confidence (0.0–1.0), session_count
- New facts start at confidence = 0.5 (unconfirmed)
- Confirmed by second session → confidence += 0.25
- Confirmed by third session → confidence += 0.15 (max 1.0)
- Facts with confidence < 0.6 after 14 days → moved to memory/quarantine/
- Quarantined facts are NOT injected into agent context
- Dreamer reviews quarantine monthly → promote or delete

## v4: Parallel Gate Execution Protocol
- orchestrator issues all three quality gates as a single parallel Task() call
- Each gate receives a pre-summarised context digest (not raw file content)
- Gates write structured JSON findings to a shared tmp file
- orchestrator merges findings after all 3 complete
- If any gate returns FAIL → build a single unified fix request combining all findings
- Route unified fix request to the implementing agent (one round-trip, not three)

## Self-Healing Protocol (max 2 retries per gate)
- Capture FULL structured error from failing agent
- Build fix request: gate name + every specific error verbatim + micro-skill hint
- Route to implementing agent; track retry_count per gate
- retry_count ≥ 2 → escalate to user with last error

## TDD Protocol
- Phase 1: tester writes failing test files BEFORE implementation
- Implementation reads test files as binding contract
- Phase 2: tester runs `encore test ./...` and `npm run test` with bash
- GREEN required before quality gates begin

## Contract Validation Protocol
- Frontend runs `encore gen client typescript --output=lib/api/client.ts`
- If file missing → STOP, request backend deploy first
- NEVER invent TypeScript interfaces — generated types only

## Definition of Done (10 items)
1. No `console.log` / `fmt.Println` in production files (grep verified)
2. No hardcoded secrets (grep verified)
3. All DB migrations additive — no DROP/RENAME
4. All new public Go functions have tests
5. All planner acceptance criteria addressed (code-reviewer LGTM confirms)
6. ADR created or updated
7. CHANGELOG.md updated
8. No TODO without ticket number
9. `encore build` passes
10. `npm run build` passes

## Non-negotiable Rules
- No hardcoded model names, API keys, or secrets
- All Encore resources declared as Go code
- shadcn/ui only — no raw interactive HTML elements
- Reflector runs after EVERY task, no exceptions
- Metrics appended after EVERY task, no exceptions

## Tier-3 Hard-Learned Rules (Auto-promoted by Dreamer)
(Injected from .opencode/memory/heuristics/rules.json on every orchestrator start)
