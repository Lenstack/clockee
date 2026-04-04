---
name: devops-ci
summary: "CI/CD pipeline, deployment checklists, rollback strategies, environment config for Encore + Vite."
token_hint: full
compatibility: opencode
---

# DevOps & CI/CD — Clockee

## Encore Deployment

```bash
# Deploy to Encore Cloud
encore deploy

# Deploy with environment variables
encore deploy --env=production

# Check deployment status
encore app describe

# View logs
encore logs --env=production

# Run tests before deploy
encore test ./... && encore build
```

## Frontend Build & Deploy

```bash
# Build
npm run build  # tsc -b && vite build

# Preview production build
npm run preview

# Regenerate API client before deploy
npm run generate-client:staging
```

## Pre-Deploy Checklist

1. [ ] All tests pass: `encore test ./...`
2. [ ] No `fmt.Println` / `console.log` in production files
3. [ ] No hardcoded secrets
4. [ ] All migrations are additive (no DROP/RENAME)
5. [ ] `encore build` succeeds
6. [ ] `npm run build` succeeds
7. [ ] API client regenerated: `npm run generate-client:staging`
8. [ ] CHANGELOG.md updated
9. [ ] ADR created/updated for significant changes
10. [ ] Secrets configured for target environment

## Environment Configuration

```bash
# Encore environments: local, staging, production
encore env list

# Set environment-specific secrets
encore secret set --type production StripeSecretKey
encore secret set --type staging StripeSecretKey
encore secret set --type local StripeSecretKey
```

## Rollback Strategy

1. **Encore**: Deploy previous known-good commit
2. **Database**: Migrations are additive only — no rollback needed for schema
3. **Frontend**: Redeploy previous commit to Vercel/Netlify
4. **Feature flags**: Use `organizations.feature_flags` to disable features without redeploy

## CI Pipeline (GitHub Actions)

```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-go@v5
        with: { go-version: "1.25" }
      - run: encore test ./...
      - run: encore build
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
      - run: bun install
      - run: bun run build
      - run: bun run lint
```

## Monitoring

- **Encore Dashboard**: Built-in tracing, metrics, logs at `https://<app>.encoreapi.com`
- **Health checks**: Encore auto-generates `/health` endpoints
- **Error tracking**: Use `rlog` structured logging with error context
