---
name: devops-ci
description: CI/CD, GitHub Actions, and deployment patterns
compatibility: opencode
metadata:
  audience: developers
  workflow: devops
  tags: [ci, cd, github-actions, encore, deployment]
---

# DevOps & CI Skill

## Encore Deployment Flow
```
git push main
  → GitHub Action runs tests
  → Encore Cloud auto-builds
  → Preview environment created for PRs
  → Manual promote to production (or auto on main)
```

## Required CI Checks (all must pass before merge)
1. `encore test ./...`     – Go tests with Encore test runner
2. `npm run test`          – Vitest component tests
3. `npm run build`         – TypeScript type check + Next.js build
4. `encore lint`           – Encore-specific lint rules
5. Security scan           – govulncheck + npm audit

## Branch Strategy
- `main`           → production
- `feature/*`      → feature branches (PR into main)
- PRs MUST have: passing CI + 1 approval + no unresolved comments

## Environment Variables Checklist
```
ENCORE_AUTH_KEY   → set in Encore secrets
DATABASE_URL      → managed by Encore (never set manually)
NEXTJS_API_URL    → set per environment in Encore config
```

## Rollback Procedure
1. Identify bad commit: `git log --oneline`
2. Revert: `git revert <sha>` (never force-push main)
3. Push revert: triggers auto-redeploy
4. Verify health in Encore dashboard

