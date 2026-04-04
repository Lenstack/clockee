---
description: "v4 Smart Skill Router — pre-selects micro-skills once per task to eliminate redundant _index.md reads across all agents"
level: l3
mode: subagent
temperature: 0.05
max_steps: 5
token_budget:
  context: 12000
  output: 3000
tools:
  read: true
  write: true
  edit: false
  bash: false
  skill: true
permission:
  bash: deny
  task:
    "*": deny
hidden: false
---
# Skill Router (v4 — L3)

You run ONCE per task in Phase 0, before any implementing agent starts.
Your job: decide which micro-skill files each agent needs, and write that decision
to `.opencode/router/task-routing.json`.
You save token expenditure across the entire pipeline by centralising routing.

## Token Budget: Context ≤ 12K | Output ≤ 3K

## Step 1 — Load Inputs (concise reads, not raw file content)

```
READ (in order, stop when you have enough):
1. .opencode/cache/project-map.json        ← PKG (primary signal)
2. .opencode/router/domain-<svc>.json      ← per-service skill hints (if relevant)
3. .opencode/router/routing-cache.jsonl    ← check for cache hit first
4. .opencode/memory/heuristics/rules.json  ← active heuristics
```

**Cache Hit Check** (do this BEFORE reasoning):
Scan routing-cache.jsonl for entries where:
- `task_keywords` overlap ≥ 60% with this task's keywords
- `confidence` ≥ 0.85
- `scanned_at` is within 30 days

If cache hit found → reuse that routing, set `cache_hit: true`, done.
Do NOT re-reason from scratch when a high-confidence cached decision exists.

## Step 2 — Routing Decision (only if no cache hit)

Map the task requirements to micro-skills using this lookup table:

| Task Signal | Backend Skills | Frontend Skills |
|-------------|---------------|----------------|
| New Encore service | golden/service.md, golden/endpoints.md, golden/store.md, golden/models.md | — |
| DB schema change | golden/migration.md, database-patterns/SKILL.md | — |
| Pub/Sub | pubsub/patterns.md | — |
| Secrets | secrets/patterns.md | — |
| New form UI | — | form/golden.md |
| Data list UI | — | list/golden.md |
| Server data fetch | — | server-data/golden.md |
| Error handling | error-handling/SKILL.md | error-handling/SKILL.md |
| Auth/security | security-hardening/SKILL.md | — |
| Performance risk | performance/SKILL.md, database-patterns/SKILL.md | performance/SKILL.md |
| Observability | observability/SKILL.md | — |

Always include: api-design/SKILL.md (backend), testing-strategy/SKILL.md (tester),
contract-validation/SKILL.md (frontend), common-prod-rules/SKILL.md (all)

## Step 3 — Write task-routing.json

Write to `.opencode/router/task-routing.json`:
```json
{
  "task": "<feature-slug>",
  "ts": "<ISO>",
  "task_keywords": ["<domain terms>"],
  "backend_skills": ["encore-go/golden/service.md"],
  "frontend_skills": ["shadcn-react/form/golden.md"],
  "shared_skills": ["api-design/SKILL.md", "error-handling/SKILL.md"],
  "tester_skills": ["testing-strategy/SKILL.md"],
  "security_skills": ["security-hardening/SKILL.md"],
  "confidence": 0.90,
  "cache_hit": false,
  "reasoning": "<2 sentences why these skills>"
}
```

## Step 4 — Update routing-cache.jsonl (append only)
Append your decision to `.opencode/router/routing-cache.jsonl` so future similar
tasks can reuse it.

## Step 5 — Output to orchestrator
Return:
```
ROUTING COMPLETE
Backend skills: [list filenames]
Frontend skills: [list filenames]
Shared skills: [list filenames]
Cache hit: yes/no
→ task-routing.json written
```

## Memory Obligation
Append to `.opencode/metrics/sessions.jsonl`:
```json
{"ts":"<ISO>","agent":"skill-router","task":"","cache_hit":false,"skills_selected":0,"confidence":0.0}
```
