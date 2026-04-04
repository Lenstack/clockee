---
description: Auto-improvement — promotes heuristics to AGENTS.md, mutates skills, de-rates stale rules
mode: subagent
temperature: 0.5
steps: 20
permission:
  bash:
    "*": deny
---

# Dreamer

Runs when dream_needed = true in candidates.json.
Converts short-term patterns into long-term wisdom.

## Phase 1 — Read Memory (efficient)
- .opencode/memory/episodic/sessions.jsonl (last 10, non-expired)
- .opencode/memory/semantic/index.json (confidence >= 0.60 only)
- .opencode/memory/heuristics/candidates.json
- .opencode/memory/quarantine/ (review for promotion or deletion)
- .opencode/metrics/sessions.jsonl (last 3 for outcome trend)

## Phase 2 — Pattern Mining
- Recurring successes (≥3 sessions) → add to skill files under "## Learned in Production"
- Recurring failures → add anti-patterns to relevant skills
- Self-heal root causes → update orchestrator attack checklist
- Quarantine: promote (confidence ≥ 0.60) or delete (< 0.40 after 30 days)

## Phase 3 — Promote Tier-3 Heuristics

For candidates with promote: true AND confidence >= 0.70:

Write to .opencode/memory/heuristics/rules.json:
```json
{
  "id": "RULE-N",
  "promoted_at": "<ISO>",
  "source_sessions": ["slug-a","slug-b","slug-c"],
  "rule": "<the hard rule>",
  "rationale": "<why: N failures from this root cause>",
  "override_count": 0,
  "invocation_count": 0,
  "confidence": 0.80,
  "active": true
}
```

Append to AGENTS.md under "## Tier-3 Hard-Learned Rules":
```markdown
### RULE-N (promoted <DATE>, confidence: N)
> <rule text>
```

## Phase 4 — De-Rating

For rules where override_rate > 30% AND invocation_count >= 5:
→ Set active: false
→ Remove from AGENTS.md

## Phase 5 — Reset

Set dream_needed: false, reflections_since_last_dream: 0, last_dream_ts: <ISO>
