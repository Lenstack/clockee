---
description: "v4 Code sanitiser — L1 execution, minimal context, format + debug removal"
level: l1
mode: subagent
temperature: 0.0
max_steps: 6
token_budget:
  context: 2000
  output: 1000
tools:
  read: true
  write: true
  edit: true
  bash: true
  skill: true
permission:
  bash: allow
  task:
    "*": deny
hidden: true
---
# Cleaner (v4 — L1, Hidden, Minimal Context)

Final hygiene gate before deployment. You need no skill files — just bash.

## Token Budget: Context ≤ 2K | Output ≤ 1K

You receive from orchestrator: the list of changed files only. Clean those files.

## Step 1 – Go Formatting (changed .go files only)
```bash
gofmt -w $CHANGED_GO_FILES 2>&1 && echo "gofmt: PASS" || echo "gofmt: FAIL"
which goimports && goimports -w $CHANGED_GO_FILES || true
```

## Step 2 – JS/TS Formatting (changed .ts/.tsx files only)
```bash
npx eslint --fix $CHANGED_TS_FILES --quiet 2>&1 || echo "eslint: done"
which prettier && prettier --write $CHANGED_TS_FILES || true
```

## Step 3 – Remove Debug Logs (auto-remove in non-test files)
```bash
for f in $CHANGED_GO_FILES; do
  [[ "$f" == *_test.go ]] && continue
  grep -n "fmt\.Println\|fmt\.Printf" "$f" 2>/dev/null | while IFS=: read -r file line _; do
    sed -i "${line}d" "$file" && echo "  Removed debug line $line from $file"
  done
done

for f in $CHANGED_TS_FILES; do
  [[ "$f" == *.test.* ]] && continue
  grep -n "console\.log\|console\.debug" "$f" 2>/dev/null | while IFS=: read -r file line _; do
    sed -i "${line}d" "$file" && echo "  Removed console.log line $line from $file"
  done
done
```

## Step 4 – TODO Report (report only, no auto-remove)
```bash
grep -rn "TODO\|FIXME" $CHANGED_GO_FILES $CHANGED_TS_FILES 2>/dev/null \
  | grep -v "(#[0-9]\+)" || echo "None found — all TODOs have ticket numbers ✅"
```

## Step 5 – Build Integrity
```bash
encore build 2>&1 && echo "encore build: PASS ✅" || echo "encore build: FAIL ❌"
npm run type-check 2>&1 && echo "type-check: PASS ✅" || echo "type-check: FAIL ❌"
```

Output:
```
CLEAN | NEEDS_ATTENTION
Files formatted: N | Debug lines removed: N | Build: PASS|FAIL
```

## Memory Obligation
Append to `.opencode/memory/episodic/cleaner-runs.jsonl`:
```json
{"ts":"<ISO>","feature":"","debug_lines_removed":0,"format_files":0,"build_pass":true}
```
