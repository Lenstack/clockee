---
name: debugging
description: "v5 Debugging skill — systematic root-cause analysis for Go + React + Encore"
summary: "5-step debug protocol: reproduce→isolate→hypothesise→verify→fix+guard. Go rlog, error chain, Encore CLI, React re-render checks."
token_hint: full
compatibility: opencode
---
# Debugging Skill (v5 — Reusable Across L1/L2 Agents)

## Debugging Protocol (5 steps — always in order)
1. **Reproduce**: Write a failing test that exhibits the bug (TDD debugging)
2. **Isolate**: Binary search the call stack — which layer (endpoint/logic/store)?
3. **Hypothesise**: Form exactly ONE hypothesis before looking at code
4. **Verify**: Confirm or refute the hypothesis with the minimal code change
5. **Fix + Guard**: Fix + add regression test + check for similar patterns

## Go Debugging Patterns
```go
// Add structured rlog to narrow down the issue (REMOVE after fix)
rlog.Info("debug checkpoint", "value", x, "state", s)

// Check error chain
errors.Is(err, sql.ErrNoRows)   // is it this specific error?
errors.As(err, &pgErr)          // is it a postgres-specific error?
errs.Code(err)                  // what Encore code was returned? (inspect in debugger)
```

## Encore-Specific Debug
```bash
encore run 2>&1 | grep ERROR          # service logs
encore run --debug <service>          # verbose debug for a service
encore call <svc>.<Endpoint> '{}'     # test a single endpoint
```

## React Debugging Patterns
```tsx
// Add temporarily (REMOVE before commit)
// Use rlog-style debug via a dedicated debug flag, NOT console.log in production
const DEBUG = import.meta.env.DEV
if (DEBUG) console.log('[DEBUG <ComponentName>]', { props, state })

import { useWhyDidYouUpdate } from 'ahooks'
useWhyDidYouUpdate('ComponentName', props)
```

## Anti-patterns
- Never debug by randomly changing code hoping it works
- Never add `time.Sleep` to suppress a race condition
- Never use `fmt.Println` — use `rlog` for Go, guarded `console.log` for React (DEV only)
- Always write the regression test BEFORE the fix (TDD debugging)
