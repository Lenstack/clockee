---
name: documentation
summary: "ADR format, README update protocol, CHANGELOG conventions, OpenAPI comment patterns."
token_hint: full
compatibility: opencode
---

# Documentation — Clockee

## ADR (Architecture Decision Record) Format

```markdown
# ADR-NNN: <Title>

**Status**: Proposed | Accepted | Deprecated | Superseded
**Date**: YYYY-MM-DD
**Context**: <What is the issue that we're seeing that is motivating this decision?>

## Decision

<What is the change that we're proposing and/or doing?>

## Consequences

<What becomes easier or more difficult to do because of this change?>

## Alternatives Considered

<What other approaches did we consider?>
```

### ADR Numbering
- Check existing ADRs in `docs/adrs/` for the next number
- Filename: `adr-001-database-per-service.md`

## CHANGELOG Conventions

```markdown
## [Unreleased]

### Added
- New feature or endpoint

### Changed
- Modified behavior (breaking changes noted)

### Fixed
- Bug fix with issue reference

### Removed
- Deprecated feature removal
```

### Rules
- One entry per logical change (not per commit)
- Use present tense: "Add", "Fix", "Change" — not "Added", "Fixed"
- Reference issue/PR numbers: `Fix login race condition (#123)`
- Group by type: Added, Changed, Fixed, Removed, Security

## README Update Protocol

When adding a new service or feature:
1. Update architecture diagram in README
2. Add service to the services table
3. Document new environment variables / secrets
4. Update setup instructions if dependencies changed

## Go Doc Comments

```go
// CreateService creates a new bookable service for the organization.
// It validates the request, checks organization membership, and publishes
// a service.created event on successful creation.
//
// Requires: auth, organization membership
// Returns: ServiceResponse on success, errs.NotFound if org not found
func (s *Server) CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.ServiceResponse, error) {
```

## Endpoint Documentation

Every Encore endpoint should have a doc comment above the function:

```go
// GetServices returns a paginated list of services for the organization.
// Supports optional search by name.
//
// Query params: page, limit, search
// Requires: auth
func (s *Server) GetServices(ctx context.Context, req *dto.ListServicesRequest) (*dto.ListServicesResponse, error) {
```
