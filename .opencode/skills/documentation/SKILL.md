---
name: documentation
description: Documentation standards – ADR, OpenAPI, README, CHANGELOG
compatibility: opencode
metadata:
  audience: developers
  workflow: docs
  tags: [documentation, adr, openapi, readme, changelog]
---

# Documentation Skill (v2)

## ADR Numbering
Scan `docs/adr/` for highest NNNN, add 1.
File name: `NNNN-<feature-slug>.md`

## CHANGELOG Format (Keep a Changelog)
```markdown
## [Unreleased]
### Added
- Feature X ([ADR-NNNN](docs/adr/NNNN-slug.md))
### Changed
### Fixed
### Security
```

## Commit Format (Conventional Commits)
```
feat(products): add price validation
fix(auth): handle token expiry gracefully
docs(adr): add ADR-0005 for order state machine
test(products): edge case for zero price
perf(db): add index on orders.created_at
chore(ci): add contract validation step
```
