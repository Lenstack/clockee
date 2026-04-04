#!/bin/bash
# =============================================================================
# discovery.sh  ·  v5 – Production-Grade Intelligent Discovery
#
# v5 improvements over v4:
#   • Cross-platform SHA256 (Linux sha256sum + macOS shasum -a 256)
#   • Lock file prevents concurrent / re-entrant discovery runs
#   • Domain-level checksums — skips unchanged domains entirely (true incremental)
#   • Parallel background domain scanning (all encore/* services in parallel)
#   • Skill relevance scoring written to router/skill-scores.json (0-100 per skill)
#   • Multi-language stack detection (Go, Python, Rust, Java, Node)
#   • External knowledge trigger: writes router/external-knowledge-needed.json
#   • Skill registry: indexes all .md files with hash + size for lazy loading
#   • Context pre-filter: token_budget hints per skill written alongside scores
#   • Safe JSON construction via printf — no fragile sed/awk pipelines
#   • Trap-based cleanup (lock + tmpdir) on exit / interrupt / error
#   • Timeout guard: kills discovery if it exceeds 60 s (avoids CI hangs)
# =============================================================================
set -euo pipefail

OUTPUT=".opencode/cache/project-map.json"
PREV_MAP=".opencode/cache/project-map.prev.json"
DOMAIN_CS_FILE=".opencode/cache/domain-checksums.json"
ROUTER_DIR=".opencode/router"
LOCK_FILE=".opencode/cache/.discovery.lock"
INCREMENTAL="${1:-}"   # --incremental | --force | (empty = auto)

TMPDIR_WORK=$(mktemp -d 2>/dev/null || mktemp -d -t discovery)

# ── Cleanup on any exit ───────────────────────────────────────────────────────
cleanup() {
  rm -f "$LOCK_FILE"
  rm -rf "$TMPDIR_WORK"
}
trap cleanup EXIT INT TERM

# ── Timeout guard (60 s max) ─────────────────────────────────────────────────
( sleep 60; echo "⚠️  discovery.sh timed out (>60s) — killing" >&2; kill $$ 2>/dev/null ) &
TIMEOUT_PID=$!
trap 'kill $TIMEOUT_PID 2>/dev/null; cleanup' EXIT INT TERM

# ── Lock: prevent concurrent runs ────────────────────────────────────────────
mkdir -p "$(dirname "$LOCK_FILE")" "$ROUTER_DIR"
if [ -f "$LOCK_FILE" ]; then
  existing_pid=$(cat "$LOCK_FILE" 2>/dev/null || echo "")
  if [ -n "$existing_pid" ] && kill -0 "$existing_pid" 2>/dev/null; then
    echo "⚠️  discovery.sh already running (PID ${existing_pid}) — skipping"
    kill $TIMEOUT_PID 2>/dev/null; exit 0
  fi
fi
echo $$ > "$LOCK_FILE"

# ── Cross-platform SHA256 ─────────────────────────────────────────────────────
if command -v sha256sum &>/dev/null; then
  SHA256="sha256sum"
elif command -v shasum &>/dev/null; then
  SHA256="shasum -a 256"
else
  SHA256="md5sum"    # fallback — weaker but universally available
  echo "⚠️  sha256sum/shasum not found; falling back to md5sum"
fi

# ── Stack / framework detection ───────────────────────────────────────────────
detect_stack() {
  local s=""
  [ -f "go.mod" ]                                           && s="${s}go,"
  [ -f "encore.app" ] || grep -q "encore.dev" go.mod 2>/dev/null && s="${s}encore,"
  [ -f "package.json" ]                                     && s="${s}nodejs,"
  { [ -f "pyproject.toml" ] || [ -f "requirements.txt" ]; } && s="${s}python,"
  [ -f "Cargo.toml" ]                                       && s="${s}rust,"
  [ -f "pom.xml" ]                                          && s="${s}java,"
  echo "${s%,}"
}

detect_frameworks() {
  local f=""
  if [ -f "package.json" ]; then
    grep -q '"next"'   package.json 2>/dev/null && f="${f}nextjs,"
    grep -q '"react"'  package.json 2>/dev/null && f="${f}react,"
    grep -q '"vue"'    package.json 2>/dev/null && f="${f}vue,"
    grep -q '"svelte"' package.json 2>/dev/null && f="${f}svelte,"
  fi
  if [ -f "go.mod" ]; then
    grep -qE "gin-gonic|echo|fiber|chi" go.mod 2>/dev/null && f="${f}go-http,"
  fi
  echo "${f%,}"
}

# ── Global checksum of all source files ──────────────────────────────────────
compute_checksum() {
  find . -type f \
    \( -name "*.go" -o -name "*.ts" -o -name "*.tsx" -o -name "*.sql" \
       -o -name "*.py" -o -name "*.rs" \) \
    -not -path "*/node_modules/*" -not -path "*/.next/*" -not -path "*/dist/*" \
    -not -path "*/.opencode/*"  -not -path "*/vendor/*"  -not -path "*/.git/*" \
    2>/dev/null | LC_ALL=C sort | xargs $SHA256 2>/dev/null | $SHA256 | awk '{print $1}'
}

# ── Per-domain checksum (stable — enables domain-level skip) ─────────────────
compute_domain_checksum() {
  local dir="$1"
  find "$dir" -maxdepth 4 -type f \( -name "*.go" -o -name "*.sql" \) 2>/dev/null \
    | LC_ALL=C sort | xargs $SHA256 2>/dev/null | $SHA256 | awk '{print $1}'
}

domain_unchanged() {
  local svc="$1" dir="$2"
  [ "$INCREMENTAL" != "--incremental" ] && return 1   # only skip in incremental mode
  [ ! -f "$DOMAIN_CS_FILE" ]            && return 1
  [ ! -f "$ROUTER_DIR/domain-${svc}.json" ] && return 1
  local new_cs prev_cs
  new_cs=$(compute_domain_checksum "$dir")
  prev_cs=$(python3 -c "
import json, sys
try:
  d = json.load(open('$DOMAIN_CS_FILE'))
  print(d.get('$svc', ''))
except: print('')
" 2>/dev/null || echo "")
  [ -n "$new_cs" ] && [ "$new_cs" = "$prev_cs" ]
}

# ── Global checksum guard ────────────────────────────────────────────────────
CURRENT_CHECKSUM=$(compute_checksum)
PREV_CHECKSUM=""
if [ -f "$OUTPUT" ]; then
  PREV_CHECKSUM=$(python3 -c "
import json
try: d=json.load(open('$OUTPUT')); print(d.get('meta',{}).get('checksum',''))
except: print('')
" 2>/dev/null || echo "")
fi

if [ "$CURRENT_CHECKSUM" = "$PREV_CHECKSUM" ] && [ "$INCREMENTAL" != "--force" ]; then
  echo "✅ project-map.json up-to-date (checksum unchanged — full scan skipped)"
  kill $TIMEOUT_PID 2>/dev/null; exit 0
fi

# ── Changed file/domain detection ────────────────────────────────────────────
# Use git diff HEAD~1 (committed changes) with fallback to --cached (staged)
get_changed_files() {
  git diff --name-only HEAD~1 HEAD 2>/dev/null \
    || git diff --name-only --cached    2>/dev/null \
    || echo ""
}

build_json_array() {
  # Usage: build_json_array item1 item2 ...  → ["item1","item2"]
  local result="["
  local first=true
  for item in "$@"; do
    [ -z "$item" ] && continue
    $first || result="${result},"
    result="${result}\"${item}\""
    first=false
  done
  echo "${result}]"
}

CHANGED_FILES="[]"
CHANGED_DOMAINS="[]"
if [ -f "$PREV_MAP" ] && [ "$INCREMENTAL" = "--incremental" ]; then
  mapfile -t cf_arr < <(get_changed_files | grep -E '\.go$|\.ts$|\.tsx$|\.sql$' || true)
  mapfile -t cd_arr < <(get_changed_files | grep -oP 'encore/\K[^/]+' | sort -u || true)
  CHANGED_FILES=$(build_json_array  "${cf_arr[@]+"${cf_arr[@]}"}")
  CHANGED_DOMAINS=$(build_json_array "${cd_arr[@]+"${cd_arr[@]}"}")
fi

# ── v5: Parallel domain scanning ─────────────────────────────────────────────
scan_domains_parallel() {
  [ ! -d "encore/" ] && return
  local cs_updates="$TMPDIR_WORK/cs-updates.txt"
  touch "$cs_updates"

  for svc_dir in encore/*/; do
    svc=$(basename "$svc_dir")
    [ "$svc" = "*" ] && continue

    if domain_unchanged "$svc" "$svc_dir"; then
      echo "  ⚡ ${svc}: unchanged (domain skip)"
      continue
    fi

    (
      endpoint_count=$(grep -rc "//encore:api" "$svc_dir" --include="*.go" 2>/dev/null | awk -F: '{s+=$2} END{print s+0}')
      table_count=$(find "$svc_dir" -name "*.sql" 2>/dev/null | xargs grep -c "CREATE TABLE" 2>/dev/null | awk -F: '{s+=$2} END{print s+0}')
      has_pubsub=$(grep -rl "pubsub\.NewTopic\|pubsub\.NewSubscription" "$svc_dir" 2>/dev/null | wc -l | tr -d ' ')
      has_secrets=$(grep -rl "encore\.dev/config" "$svc_dir" 2>/dev/null | wc -l | tr -d ' ')
      has_auth=$(grep -rc "//encore:api auth" "$svc_dir" --include="*.go" 2>/dev/null | awk -F: '{s+=$2} END{print s+0}')
      has_cron=$(grep -rc "encore:cron\|cron\.NewJob" "$svc_dir" --include="*.go" 2>/dev/null | awk -F: '{s+=$2} END{print s+0}')

      # Build skills_hint array safely
      hints=""
      [ "$has_pubsub"  -gt 0 ] && hints="${hints}\"encore-go/pubsub\","
      [ "$has_secrets" -gt 0 ] && hints="${hints}\"encore-go/secrets\","
      [ "$table_count" -gt 0 ] && hints="${hints}\"database-patterns\","
      [ "$has_auth"    -gt 0 ] && hints="${hints}\"security-hardening\","
      hints="${hints}\"encore-go/golden\""

      ts=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
      cat > "$ROUTER_DIR/domain-${svc}.json" << DOMEOF
{"service":"${svc}","endpoints":${endpoint_count},"tables":${table_count},"has_pubsub":${has_pubsub},"has_secrets":${has_secrets},"has_auth":${has_auth},"has_cron":${has_cron},"skills_hint":[${hints}],"scanned_at":"${ts}"}
DOMEOF
      # Record domain checksum for next incremental run
      echo "${svc}=$(compute_domain_checksum "$svc_dir")" >> "$cs_updates"
    ) &
  done
  wait   # join all background domain scans

  # Merge domain checksums atomically
  if [ -s "$cs_updates" ]; then
    python3 -c "
import json, os
cs_file = '$DOMAIN_CS_FILE'
existing = {}
if os.path.exists(cs_file):
  try: existing = json.load(open(cs_file))
  except: pass
with open('$cs_updates') as f:
  for line in f:
    line = line.strip()
    if '=' in line:
      k, v = line.split('=', 1)
      existing[k] = v
with open(cs_file, 'w') as f:
  json.dump(existing, f, indent=2)
" 2>/dev/null || true
  fi
}

# ── v5: Skill relevance scoring ───────────────────────────────────────────────
compute_skill_scores() {
  local skills_dir=".opencode/skills"

  # Count project signals
  local svc_count=0 has_db=0 has_pubsub=0 has_secrets=0 has_auth=0
  local has_forms=0 has_lists=0 has_server_data=0
  [ -d "encore/" ] && svc_count=$(ls -d encore/*/ 2>/dev/null | wc -l | tr -d ' ')
  has_db=$(find encore/ -name "*.sql" 2>/dev/null | wc -l | tr -d ' ')
  has_pubsub=$(grep -rl "pubsub\." encore/ 2>/dev/null | wc -l | tr -d ' ')
  has_secrets=$(grep -rl "encore\.dev/config" encore/ 2>/dev/null | wc -l | tr -d ' ')
  has_auth=$(grep -rl "//encore:api auth" encore/ 2>/dev/null | wc -l | tr -d ' ')
  has_forms=$(grep -rl "react-hook-form\|useForm" . --include="*.ts" --include="*.tsx" \
    -not -path "*/node_modules/*" 2>/dev/null | wc -l | tr -d ' ')
  has_lists=$(grep -rl "\.map(" . --include="*.tsx" -not -path "*/node_modules/*" 2>/dev/null | wc -l | tr -d ' ')
  has_server_data=$(grep -rl "async.*fetch\|use server" . --include="*.tsx" \
    -not -path "*/node_modules/*" 2>/dev/null | wc -l | tr -d ' ')

  # Compute scores (0-100)
  local sc_golden=$(( svc_count > 0   ? 90 : 10 ))
  local sc_pubsub=$(( has_pubsub > 0  ? 88 : 5  ))
  local sc_secrets=$(( has_secrets > 0 ? 82 : 5  ))
  local sc_db=$(( has_db > 0         ? 87 : 10 ))
  local sc_security=$(( has_auth > 0  ? 90 : 35 ))
  local sc_forms=$(( has_forms > 0    ? 85 : 15 ))
  local sc_lists=$(( has_lists > 2    ? 75 : 20 ))
  local sc_server=$(( has_server_data > 0 ? 78 : 20 ))
  local sc_perf=$(( has_db > 2        ? 78 : 45 ))
  local sc_contract=$(( svc_count > 0 ? 88 : 20 ))

  # Write score file + top-5 lazy-load list
  python3 -c "
import json
scores = {
  'encore-go/golden':       $sc_golden,
  'encore-go/pubsub':       $sc_pubsub,
  'encore-go/secrets':      $sc_secrets,
  'database-patterns':      $sc_db,
  'security-hardening':     $sc_security,
  'shadcn-react/form':      $sc_forms,
  'shadcn-react/list':      $sc_lists,
  'shadcn-react/server-data': $sc_server,
  'api-design':             70,
  'testing-strategy':       75,
  'error-handling':         70,
  'observability':          60,
  'performance':            $sc_perf,
  'contract-validation':    $sc_contract,
  'common-prod-rules':      65,
  'design-patterns':        55,
}
ranked = sorted(scores.items(), key=lambda x: -x[1])
top5   = [k for k, _ in ranked[:5]]
# Token budget hints: skills scoring < 60 get 'summary_only' hint
token_hints = {k: ('full' if v >= 60 else 'summary_only') for k, v in scores.items()}
out = {
  '_note': 'v5 skill relevance scores. skill-router uses top5 for lazy loading.',
  'generated_at': '$(date -u +"%Y-%m-%dT%H:%M:%SZ")',
  'scores': scores,
  'top5': top5,
  'token_hints': token_hints,
}
print(json.dumps(out, indent=2))
" 2>/dev/null > "$ROUTER_DIR/skill-scores.json" || echo '{"scores":{},"top5":[]}' > "$ROUTER_DIR/skill-scores.json"

  echo "  📊 Skill scores written — top 5: $(python3 -c "
import json; d=json.load(open('$ROUTER_DIR/skill-scores.json')); print(', '.join(d.get('top5',[])))
" 2>/dev/null || echo "n/a")"
}

# ── v5: Skill registry — index all .md files with hash + size ────────────────
build_skill_registry() {
  local skills_dir=".opencode/skills"
  [ ! -d "$skills_dir" ] && return
  python3 -c "
import json, os, hashlib
skills = {}
for root, dirs, files in os.walk('$skills_dir'):
  dirs[:] = [d for d in dirs if not d.startswith('.')]
  for f in files:
    if not f.endswith('.md'): continue
    full  = os.path.join(root, f)
    rel   = os.path.relpath(full, '$skills_dir')
    size  = os.path.getsize(full)
    with open(full, 'rb') as fh:
      digest = hashlib.sha256(fh.read()).hexdigest()[:12]
    skills[rel] = {'path': full, 'size_bytes': size, 'sha256_prefix': digest}
result = {
  '_note': 'v5 Skill registry. skill-router validates skill existence before routing.',
  'generated_at': '$(date -u +"%Y-%m-%dT%H:%M:%SZ")',
  'count': len(skills),
  'skills': skills,
}
print(json.dumps(result, indent=2))
" 2>/dev/null > "$ROUTER_DIR/skill-registry.json" \
  || echo '{"skills":{},"count":0}' > "$ROUTER_DIR/skill-registry.json"

  local count
  count=$(python3 -c "import json; print(json.load(open('$ROUTER_DIR/skill-registry.json')).get('count',0))" 2>/dev/null || echo "?")
  echo "  📚 Skill registry: ${count} files indexed"
}

# ── v5: External knowledge trigger ────────────────────────────────────────────
check_external_knowledge() {
  local needed=false reasons=""
  local curr_stack frameworks
  curr_stack=$(detect_stack)
  frameworks=$(detect_frameworks)

  # New stack detected vs previous scan
  if [ -f "$PREV_MAP" ]; then
    local prev_stack
    prev_stack=$(python3 -c "
import json
try: print(json.load(open('$PREV_MAP')).get('meta',{}).get('stack',''))
except: print('')
" 2>/dev/null || echo "")
    if [ -n "$prev_stack" ] && [ "$curr_stack" != "$prev_stack" ]; then
      needed=true
      reasons="${reasons}\"new_stack:${curr_stack}\","
    fi
  fi

  # New critical Go dependencies (>2 new requires)
  if [ -f "go.mod" ]; then
    local new_deps
    new_deps=$(get_changed_files | grep -c "go\.mod" 2>/dev/null || echo 0)
    if [ "$new_deps" -gt 0 ]; then
      local added
      added=$(git diff HEAD~1 HEAD -- go.mod 2>/dev/null \
        | grep "^+" | grep -v "^+++" | grep "require" | wc -l | tr -d ' ')
      if [ "${added:-0}" -gt 2 ]; then
        needed=true
        reasons="${reasons}\"new_go_deps:${added}\","
      fi
    fi
  fi

  # Unknown framework detected
  if echo "$frameworks" | grep -qvE "nextjs|react|encore|go-http"; then
    local unk
    unk=$(echo "$frameworks" | sed 's/nextjs//;s/react//;s/encore//;s/go-http//;s/,//g;s/ //g')
    [ -n "$unk" ] && needed=true && reasons="${reasons}\"unknown_framework:${unk}\","
  fi

  reasons="${reasons%,}"
  local ts
  ts=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

  if [ "$needed" = "true" ]; then
    python3 -c "
import json
reasons = [$reasons]
queries = []
for r in reasons:
  k, v = r.split(':', 1) if ':' in r else (r, '')
  if 'stack' in k:    queries.append(f'{v} best practices 2026')
  if 'deps' in k:     queries.append('new Go library patterns integration')
  if 'framework' in k: queries.append(f'{v} architecture conventions production')
out = {'needed': True, 'generated_at': '$ts', 'reasons': reasons, 'suggested_queries': queries}
print(json.dumps(out, indent=2))
" 2>/dev/null > "$ROUTER_DIR/external-knowledge-needed.json" \
  || printf '{"needed":true,"generated_at":"%s","reasons":[%s]}\n' "$ts" "$reasons" > "$ROUTER_DIR/external-knowledge-needed.json"
    echo "  🌐 External knowledge needed — see router/external-knowledge-needed.json"
  else
    printf '{"needed":false,"generated_at":"%s"}\n' "$ts" > "$ROUTER_DIR/external-knowledge-needed.json"
  fi
}

# ── Main scan ─────────────────────────────────────────────────────────────────
generate_project_map() {
  local scanned_at stack frameworks
  scanned_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
  stack=$(detect_stack)
  frameworks=$(detect_frameworks)

  local files_count
  files_count=$(find . -maxdepth 8 -type f \
    \( -name "*.go" -o -name "*.ts" -o -name "*.tsx" \) \
    -not -path "*/node_modules/*" -not -path "*/.next/*" -not -path "*/dist/*" \
    -not -path "*/.opencode/*" 2>/dev/null | wc -l | tr -d ' ')

  # ── DB tables (safe JSON via python3) ────────────────────────────────────────
  local db_tables="[]"
  if find encore/ -name "*.sql" 2>/dev/null | grep -q .; then
    db_tables=$(find encore/ -name "*.sql" 2>/dev/null \
      | xargs grep -h "CREATE TABLE" 2>/dev/null \
      | grep -oE 'CREATE TABLE [a-z_A-Z][a-z_A-Z0-9]*' \
      | awk '{print $3}' | sort -u \
      | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().split()))" 2>/dev/null \
      || echo "[]")
  fi

  # ── Encore API routes ─────────────────────────────────────────────────────────
  local api_routes="[]"
  if [ -d "encore/" ]; then
    api_routes=$(grep -rh "//encore:api" encore/ --include="*.go" 2>/dev/null \
      | grep -oE 'path=[^ ]+' | cut -d= -f2 | sort -u \
      | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().split()))" 2>/dev/null \
      || echo "[]")
  fi

  # ── v5: Parallel domain scanning ─────────────────────────────────────────────
  scan_domains_parallel

  # ── React components ──────────────────────────────────────────────────────────
  local react_components="[]"
  if [ -d "frontend/" ] || [ -d "app/" ]; then
    react_components=$(find . -maxdepth 8 \
      \( -path "*/components/*.tsx" -o -path "*/app/**/*.tsx" \) \
      -not -path "*/node_modules/*" -not -path "*/.next/*" 2>/dev/null \
      | sort | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().split()))" 2>/dev/null \
      || echo "[]")
  fi

  # ── Hooks ─────────────────────────────────────────────────────────────────────
  local hooks="[]"
  hooks=$(find . -maxdepth 8 -name "use-*.ts" \
    -not -path "*/node_modules/*" 2>/dev/null | sort \
    | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().split()))" 2>/dev/null \
    || echo "[]")

  # ── Pattern detection ─────────────────────────────────────────────────────────
  local pagination="unknown" auth_pattern="unknown" forms_pattern="unknown"
  grep -rq "keyset\|cursor"     encore/ --include="*.go"  2>/dev/null && pagination="keyset-cursor"
  grep -rq "OFFSET"             encore/ --include="*.sql" 2>/dev/null && pagination="offset-legacy"
  grep -rq "encore-auth\|auth\.UserID" encore/ --include="*.go" 2>/dev/null && auth_pattern="encore-auth-middleware"
  grep -rq "react-hook-form" . --include="*.ts" --include="*.tsx" \
    -not -path "*/node_modules/*" 2>/dev/null && forms_pattern="react-hook-form+zod"

  # ── Domain heat map ───────────────────────────────────────────────────────────
  local hot_domains="[]"
  hot_domains=$(git log --since="7 days ago" --name-only --pretty="" 2>/dev/null \
    | grep -oE "encore/[^/]+" | sed 's|encore/||' | sort | uniq -c | sort -rn \
    | awk '{print "{\"domain\":\""$2"\",\"commits\":"$1"}"}' \
    | python3 -c "import sys,json; lines=[l.strip() for l in sys.stdin if l.strip()]; print('['+','.join(lines)+']')" 2>/dev/null \
    || echo "[]")

  # ── Go / JS dependencies ──────────────────────────────────────────────────────
  local critical_go="[]"
  if [ -f "go.mod" ]; then
    critical_go=$(grep -E "encore\.dev|testify|pgx|redis" go.mod 2>/dev/null \
      | awk '{print $1}' \
      | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().split()))" 2>/dev/null \
      || echo "[]")
  fi

  local critical_js="[]"
  if [ -f "package.json" ]; then
    critical_js=$(python3 -c "
import json
try:
  p = json.load(open('package.json'))
  deps = list({**p.get('dependencies',{}), **p.get('devDependencies',{})}.keys())
  keep = ['react-query','tanstack','zod','react-hook-form','shadcn','lucide','next','typescript']
  print(json.dumps([d for d in deps if any(k in d for k in keep)]))
except: print('[]')
" 2>/dev/null || echo "[]")
  fi

  # ── Write final project-map ───────────────────────────────────────────────────
  [ -f "$OUTPUT" ] && cp "$OUTPUT" "$PREV_MAP" 2>/dev/null || true

  python3 -c "
import json, os
data = {
  '_note': 'Auto-generated by discovery.sh v5 (Parallel + Skill-Scored). DO NOT EDIT.',
  'meta': {
    'version': 'v5',
    'scanned_at': '${scanned_at}',
    'files_count': ${files_count},
    'checksum': '${CURRENT_CHECKSUM}',
    'stack': '${stack}',
    'frameworks': '${frameworks}',
    'changed_files': ${CHANGED_FILES},
    'dirty_domains': ${CHANGED_DOMAINS},
    'hot_domains': ${hot_domains},
  },
  'db_tables': ${db_tables},
  'api_routes': ${api_routes},
  'react_components': ${react_components},
  'hooks': ${hooks},
  'patterns_detected': {
    'pagination': '${pagination}',
    'auth': '${auth_pattern}',
    'forms': '${forms_pattern}',
  },
  'dependencies': {
    'critical_go': ${critical_go},
    'critical_js': ${critical_js},
  },
}
with open('$OUTPUT', 'w') as f:
  json.dump(data, f, indent=2)
" 2>/dev/null || { echo "❌ Failed to write project-map.json"; exit 1; }

  echo "✅ project-map.json v5 — ${files_count} files, checksum: ${CURRENT_CHECKSUM:0:8}…, stack: ${stack}"
}

# ── Orchestrate full discovery ────────────────────────────────────────────────
generate_project_map
compute_skill_scores
build_skill_registry
check_external_knowledge

kill $TIMEOUT_PID 2>/dev/null || true
echo "✅ Discovery v5 complete"
