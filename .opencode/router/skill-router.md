# Skill Router — v5 Directory

This directory is managed by discovery.sh v5 and the skill-router agent.

## Files
| File | Written by | Purpose |
|------|-----------|---------|
| `domain-<svc>.json`      | discovery.sh | Per-service skill hints + endpoint counts |
| `skill-scores.json`      | discovery.sh | Relevance scores (0-100) per skill for this project |
| `skill-registry.json`    | discovery.sh | All .md skill files with hash + size (existence validation) |
| `external-knowledge-needed.json` | discovery.sh | Triggers L3 web search when stack changes |
| `task-routing.json`      | skill-router agent | Active task's exact skill file list |
| `routing-cache.jsonl`    | skill-router agent | Historical routing decisions (JSONL — one entry per line)

## How the Router Works (v5)
1. Orchestrator calls skill-router ONCE at Phase 0 per task
2. skill-router reads (in order, lazy-stops when enough signal is found):
   a. `skill-scores.json`        — project-level relevance ranking (fast, pre-computed)
   b. `skill-registry.json`      — validate skill files actually exist before routing
   c. `routing-cache.jsonl`      — check for ≥0.85-confidence cache hit first
   d. `domain-<svc>.json`        — per-service hints only if cache miss
   e. `external-knowledge-needed.json` — trigger web search if stack changed
3. Writes `task-routing.json` with validated, scored skill file list
4. Implementing agents read ONLY task-routing.json — never _index.md
5. token_hints in skill-scores.json controls depth: `full` vs `summary_only`

## task-routing.json format (v5)
```json
{
  "task": "<feature-slug>",
  "ts": "<ISO>",
  "task_keywords": ["<domain terms>"],
  "backend_skills":  [{"file": "encore-go/golden/service.md",   "load": "full"}],
  "frontend_skills": [{"file": "shadcn-react/form/golden.md",   "load": "full"}],
  "shared_skills":   [{"file": "api-design/SKILL.md",           "load": "full"},
                      {"file": "design-patterns/SKILL.md",      "load": "summary_only"}],
  "tester_skills":   [{"file": "testing-strategy/SKILL.md",     "load": "full"}],
  "security_skills": [{"file": "security-hardening/SKILL.md",   "load": "full"}],
  "validated": true,
  "confidence": 0.92,
  "cache_hit": false,
  "reasoning": "<2 sentences>",
  "external_knowledge_needed": false
}
```

The `load` field controls token cost:
- `full`         — load the entire skill file (high-relevance skills)
- `summary_only` — load only the first H2 section (low-relevance, saves ~70% tokens)
