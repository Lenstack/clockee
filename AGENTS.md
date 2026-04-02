# Production Rules – Go + Encore + React + shadcn (2026)

## Mandatory Pipeline (every feature, no exceptions)

```
[User Request]
      │
      ▼
  planner          ← clarify, decompose, acceptance criteria
      │
      ▼
  architect        ← design, ADR, data model
      │
      ├──► go-encore-backend      (if backend work)
      └──► react-shadcn-frontend  (if frontend work)
                │
                ▼
     ┌──────────────────────────┐
     │  PARALLEL QUALITY GATES  │
     │  code-reviewer           │
     │  tester                  │
     │  security-auditor        │
     │  performance-analyst     │
     └──────────────────────────┘
                │
                ▼
  deployer + documentation
                │
                ▼
  reflector     ← always last; updates memory + skills
                │
                ▼
  [Auto-Dream]  ← hidden; runs after ≥3 reflector writes to synthesise wisdom
```

## Auto-Memory Protocol
Every agent MUST append a structured JSON entry to its designated memory file
in `.opencode/memory/` before finishing. See individual agent instructions.

## Auto-Dream Protocol
The `dreamer` hidden agent reads ALL memory files, finds cross-cutting patterns,
and writes consolidated insight entries to `.opencode/memory/dream/`.
Trigger: manually with `@dreamer synthesise` or automatically after 3+ reflections.

## Non-negotiable Rules
- No hardcoded API keys, secrets, or model names
- All Encore resources declared in Go code (no magic)
- shadcn/ui components only – no raw HTML buttons/inputs
- Every new public function has a corresponding test
- ADR written before any significant architecture change
- Reflector runs after EVERY completed task
