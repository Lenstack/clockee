---
name: documentation
description: Documentation standards – ADR, OpenAPI, README, Changelog
compatibility: opencode
metadata:
  audience: developers
  workflow: docs
  tags: [documentation, adr, openapi, readme, changelog]
---

# Documentation Skill

## ADR Template Location
`docs/adr/NNNN-<slug>.md`
Number sequentially. Never reuse numbers.

## ADR Status Lifecycle
Proposed → Accepted → (Deprecated | Superseded by NNNN)

## README Structure
```markdown
# Project Name
> One-line description

## Prerequisites
- Go 1.23+
- Node 20+
- Encore CLI

## Setup
\`\`\`bash
encore run       # starts backend
npm run dev      # starts frontend
\`\`\`

## Architecture
Brief description + link to docs/adr/

## Contributing
PR process, branch naming, commit format
```

## Commit Format (Conventional Commits)
```
feat(products): add price validation
fix(auth): handle token expiry gracefully
docs(adr): add ADR for order state machine
test(products): add edge case for zero price
perf(db): add index on orders.created_at
```

## CHANGELOG Format (Keep a Changelog)
```markdown
## [Unreleased]
### Added
### Changed
### Fixed
### Security
```

