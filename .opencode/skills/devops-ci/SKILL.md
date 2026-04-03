---
name: devops-ci
description: CI/CD, GitHub Actions, Encore deployment, pre-commit hooks
compatibility: opencode
metadata:
  audience: developers
  workflow: devops
  tags: [ci, cd, github-actions, encore, pre-commit]
---

# DevOps & CI Skill (v2)

## CI Job Order
1. backend (Go tests + govulncheck)
2. frontend (type-check + Vitest + npm audit + build)
3. e2e (Playwright — PRs only, needs 1+2 to pass)
4. contract-check (encore gen client + diff)
5. quality-gate (needs all above)

## Encore Deploy Flow
```
git push main → Encore Cloud auto-builds → preview env created →
manual promote to production (or auto on main merge)
```

## Rollback
```bash
git revert <bad-sha>   # creates a revert commit
git push origin main   # triggers auto-redeploy
```
