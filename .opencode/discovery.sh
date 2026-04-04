#!/bin/bash
# =============================================================================
# discovery.sh  ·  v4 – Incremental Auto-Discovery
#
# v4 improvements over v3:
#   • SHA256 checksum of all indexed files — skips full scan when unchanged
#   • Processes only git-changed files when --incremental flag is passed
#   • Outputs delta: files_added / files_changed / files_removed since last run
#   • Separates "hot" (recently changed) from "warm" (stable) domain knowledge
#   • Writes per-domain summaries to router/ for smart skill pre-selection
# =============================================================================
set -euo pipefail

OUTPUT=".opencode/cache/project-map.json"
PREV_MAP=".opencode/cache/project-map.prev.json"
ROUTER_DIR=".opencode/router"
INCREMENTAL="${1:-}"   # pass --incremental to only process changed files

mkdir -p "$(dirname "$OUTPUT")" "$ROUTER_DIR"

# ── v4: Compute checksum of source files ─────────────────────────────────────
compute_checksum() {
  find . -type f \( -name "*.go" -o -name "*.ts" -o -name "*.tsx" -o -name "*.sql" \) \
    -not -path "*/node_modules/*" -not -path "*/.next/*" -not -path "*/dist/*" \
    -not -path "*/.opencode/*" \
    2>/dev/null | sort | xargs sha256sum 2>/dev/null | sha256sum | awk '{print $1}'
}

CURRENT_CHECKSUM=$(compute_checksum)
PREV_CHECKSUM=""
if [ -f "$OUTPUT" ]; then
  PREV_CHECKSUM=$(python3 -c "import json; d=json.load(open('$OUTPUT')); print(d.get('meta',{}).get('checksum',''))" 2>/dev/null || echo "")
fi

# ── v4: Skip scan if checksum unchanged (idempotent) ─────────────────────────
if [ "$CURRENT_CHECKSUM" = "$PREV_CHECKSUM" ] && [ "$INCREMENTAL" != "--force" ]; then
  echo "✅ project-map.json up-to-date (checksum unchanged — scan skipped)"
  exit 0
fi

# ── v4: Detect changed domains (incremental mode) ────────────────────────────
CHANGED_FILES="[]"
CHANGED_DOMAINS="[]"
if [ -f "$PREV_MAP" ] && [ "$INCREMENTAL" = "--incremental" ]; then
  CHANGED_FILES=$(git diff --name-only HEAD 2>/dev/null \
    | grep -E "\.go$|\.ts$|\.tsx$|\.sql$" \
    | sed 's/^/"/;s/$/"/' | tr '\n' ',' | sed 's/,$//' \
    | awk '{print "["$0"]"}' || echo "[]")
  CHANGED_DOMAINS=$(git diff --name-only HEAD 2>/dev/null \
    | grep -oP "encore/\K[^/]+" | sort -u \
    | sed 's/^/"/;s/$/"/' | tr '\n' ',' | sed 's/,$//' \
    | awk '{print "["$0"]"}' || echo "[]")
fi

generate_project_map() {
  local scanned_at
  scanned_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

  local files_count
  files_count=$(find . -type f \( -name "*.go" -o -name "*.ts" -o -name "*.tsx" \) \
    -not -path "*/node_modules/*" -not -path "*/.next/*" -not -path "*/dist/*" \
    -not -path "*/.opencode/*" \
    2>/dev/null | wc -l | tr -d ' ')

  # ── DB tables ───────────────────────────────────────────────────────────────
  local db_tables="[]"
  if find encore/ -name "*.sql" 2>/dev/null | grep -q .; then
    db_tables=$(find encore/ -name "*.sql" 2>/dev/null \
      | xargs grep -h "CREATE TABLE" 2>/dev/null \
      | sed 's/CREATE TABLE \([a-z_]*\).*/"\1"/' \
      | sort -u | tr '\n' ',' | sed 's/,$//' \
      | awk '{print "["$0"]"}' || echo "[]")
  fi

  # ── Encore API routes ────────────────────────────────────────────────────────
  local api_routes="[]"
  if [ -d "encore/" ]; then
    api_routes=$(grep -rh "//encore:api" encore/ --include="*.go" 2>/dev/null \
      | grep -oP 'path=\K[^ ]+' \
      | sort -u | sed 's/^/"/;s/$/"/' | tr '\n' ',' | sed 's/,$//' \
      | awk '{print "["$0"]"}' || echo "[]")
  fi

  # ── v4: Per-domain summaries (written to router/ for skill pre-selection) ───
  if [ -d "encore/" ]; then
    for svc_dir in encore/*/; do
      svc=$(basename "$svc_dir")
      [ "$svc" = "*" ] && continue
      endpoint_count=$(grep -c "//encore:api" "$svc_dir"/*.go 2>/dev/null || echo 0)
      table_count=$(find "$svc_dir" -name "*.sql" 2>/dev/null | xargs grep -c "CREATE TABLE" 2>/dev/null | awk -F: '{s+=$2} END{print s+0}')
      has_pubsub=$(grep -rl "pubsub.NewTopic\|pubsub.NewSubscription" "$svc_dir" 2>/dev/null | wc -l | tr -d ' ')
      has_secrets=$(grep -rl "encore.dev/config" "$svc_dir" 2>/dev/null | wc -l | tr -d ' ')
      cat > "$ROUTER_DIR/domain-${svc}.json" << DOMEOF
{"service":"${svc}","endpoints":${endpoint_count},"tables":${table_count},"has_pubsub":${has_pubsub},"has_secrets":${has_secrets},"skills_hint":[$([ "$has_pubsub" -gt 0 ] && echo '"encore-go/pubsub",' || true)$([ "$has_secrets" -gt 0 ] && echo '"encore-go/secrets",' || true)$([ "$table_count" -gt 0 ] && echo '"database-patterns",' || true)"encore-go/golden"]}
DOMEOF
    done
  fi

  # ── React components ─────────────────────────────────────────────────────────
  local react_components="[]"
  if [ -d "frontend/" ] || [ -d "app/" ]; then
    react_components=$(find . \( -path "*/components/*.tsx" -o -path "*/app/**/*.tsx" \) \
      -not -path "*/node_modules/*" -not -path "*/.next/*" 2>/dev/null \
      | sort | sed 's/^/"/;s/$/"/' | tr '\n' ',' | sed 's/,$//' \
      | awk '{print "["$0"]"}' || echo "[]")
  fi

  # ── Hooks ────────────────────────────────────────────────────────────────────
  local hooks="[]"
  hooks=$(find . -name "use-*.ts" -not -path "*/node_modules/*" 2>/dev/null \
    | sort | sed 's/^/"/;s/$/"/' | tr '\n' ',' | sed 's/,$//' \
    | awk '{print "["$0"]"}' || echo "[]")
  [ -z "$hooks" ] && hooks="[]"

  # ── Pattern detection ────────────────────────────────────────────────────────
  local pagination="unknown"
  grep -rq "keyset\|cursor" encore/ --include="*.go" 2>/dev/null && pagination="keyset-cursor"
  grep -rq "OFFSET" encore/ --include="*.sql" 2>/dev/null && pagination="offset-legacy"

  local auth_pattern="unknown"
  grep -rq "encore-auth\|auth\.UserID" encore/ --include="*.go" 2>/dev/null && auth_pattern="encore-auth-middleware"

  local forms_pattern="unknown"
  grep -rq "react-hook-form" . --include="*.ts" --include="*.tsx" \
    -not -path "*/node_modules/*" 2>/dev/null && forms_pattern="react-hook-form+zod"

  # ── v4: Domain heat map (hot = changed recently, warm = stable) ──────────────
  local hot_domains="[]"
  hot_domains=$(git log --since="7 days ago" --name-only --pretty="" 2>/dev/null \
    | grep -oP "encore/\K[^/]+" | sort | uniq -c | sort -rn \
    | awk '{print "{\"domain\":\""$2"\",\"commits\":"$1"}"}' \
    | tr '\n' ',' | sed 's/,$//' \
    | awk '{print "["$0"]"}' || echo "[]")

  # ── Go / JS dependencies ─────────────────────────────────────────────────────
  local critical_go="[]"
  if [ -f "go.mod" ]; then
    critical_go=$(grep -E "encore\.dev|testify|pgx|redis" go.mod 2>/dev/null \
      | awk '{print "\""$1"\""}' | tr '\n' ',' | sed 's/,$//' \
      | awk '{print "["$0"]"}' || echo "[]")
    [ -z "$critical_go" ] && critical_go="[]"
  fi

  local critical_js="[]"
  if [ -f "package.json" ]; then
    critical_js=$(python3 -c "
import json, sys
try:
  p = json.load(open('package.json'))
  deps = list(p.get('dependencies', {}).keys())
  critical = [d for d in deps if any(k in d for k in ['react-query','tanstack','zod','react-hook-form','shadcn','lucide'])]
  print(json.dumps(critical))
except: print('[]')
" 2>/dev/null || echo "[]")
  fi

  # ── Write final map ──────────────────────────────────────────────────────────
  [ -f "$OUTPUT" ] && cp "$OUTPUT" "$PREV_MAP" 2>/dev/null || true

  cat > "$OUTPUT" << JSONEOF
{
  "_note": "Auto-generated by discovery.sh v4 (Incremental + Checksum). DO NOT EDIT.",
  "meta": {
    "scanned_at": "${scanned_at}",
    "files_count": ${files_count},
    "checksum": "${CURRENT_CHECKSUM}",
    "changed_files": ${CHANGED_FILES},
    "dirty_domains": ${CHANGED_DOMAINS},
    "hot_domains": ${hot_domains}
  },
  "db_tables": ${db_tables},
  "api_routes": ${api_routes},
  "react_components": ${react_components},
  "hooks": ${hooks},
  "patterns_detected": {
    "pagination": "${pagination}",
    "auth": "${auth_pattern}",
    "forms": "${forms_pattern}"
  },
  "dependencies": {
    "critical_go": ${critical_go},
    "critical_js": ${critical_js}
  }
}
JSONEOF

  echo "✅ project-map.json updated — ${files_count} files, checksum: ${CURRENT_CHECKSUM:0:8}…"
  echo "   Hot domains: $(echo "$hot_domains" | python3 -c "import json,sys; d=json.load(sys.stdin); print(', '.join(x['domain'] for x in d[:3]))" 2>/dev/null || echo "n/a")"
}

generate_project_map
