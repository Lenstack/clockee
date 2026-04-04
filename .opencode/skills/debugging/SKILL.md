---
name: debugging
description: "v4 Debugging skill — systematic root cause analysis for Go + React + Encore"
compatibility: opencode
---
# Debugging Skill (v4 — Reusable Across L1/L2 Agents)

## Debugging Protocol (5 steps — always in order)
1. **Reproduce**: Write a failing test that exhibits the bug (TDD debugging)
2. **Isolate**: Binary search the call stack — which layer (endpoint/logic/store)?
3. **Hypothesise**: Form exactly ONE hypothesis before looking at code
4. **Verify**: Confirm or refute the hypothesis with the minimal code change
5. **Fix + Guard**: Fix + add regression test + check for similar patterns

## Go Debugging Patterns
```go
// Add structured rlog to narrow down the issue (remove after fix)
rlog.Info("debug checkpoint", "value", x, "state", s)

// Check error chain
errors.Is(err, sql.ErrNoRows)   // is it this specific error?
errors.As(err, &pgErr)           // is it a postgres-specific error?
fmt.Println(errs.Code(err))      // what Encore code was returned?
```

## Encore-Specific Debug
```bash
# Check service logs in dev
encore run 2>&1 | grep ERROR

# Check a specific service
encore run --debug <service>

# Test a single endpoint
encore call <service>.<Endpoint> '{"name":"test"}'
```

## React Debugging Patterns
```tsx
// Add to component temporarily (REMOVE before commit)
console.log('[DEBUG <ComponentName>]', { props, state })

// Check why a component re-renders
import { useWhyDidYouUpdate } from 'ahooks'
useWhyDidYouUpdate('ComponentName', props)
```

## Anti-patterns
- Never debug by randomly changing code and hoping it works
- Never add `time.Sleep` to "wait for the race to disappear"
- Never console.log in a loop that runs thousands of times
- Always write the regression test BEFORE the fix (TDD debugging)
