---
description: Run the full DoD checklist and prepare for deployment
---

Run the Definition of Done validation:

```bash
echo "=== DoD Check ==="

# DoD-1: No debug code
grep -rn "fmt\.Println\|console\.log\|debugger;" \
  --include="*.go" --include="*.ts" --include="*.tsx" \
  --exclude-dir={node_modules,.next,dist} \
  --exclude="*_test*" . 2>/dev/null \
  && echo "❌ DoD-1: debug code found" || echo "✅ DoD-1: no debug code"

# DoD-2: No hardcoded secrets
grep -rn 'password\s*=\s*["'"'"']\|api_key\s*=\s*["'"'"']' \
  --include="*.go" --include="*.ts" --include="*.py" . 2>/dev/null \
  && echo "❌ DoD-2: hardcoded secrets found" || echo "✅ DoD-2: no hardcoded secrets"

# DoD-3: No destructive migrations
grep -rn "DROP COLUMN\|RENAME COLUMN\|DROP TABLE" \
  --include="*.sql" . 2>/dev/null \
  && echo "❌ DoD-3: destructive migration found" || echo "✅ DoD-3: migrations safe"

# DoD-4: Build passes
encore build 2>&1 && echo "✅ DoD-4: build passes" || echo "❌ DoD-4: build failed"
```

Report results. If all pass, provide deployment checklist.
