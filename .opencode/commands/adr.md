---
description: Create an Architecture Decision Record for the current design decision
---

Create an ADR in docs/adr/.

First list existing ADRs:
```bash
ls docs/adr/ 2>/dev/null | sort
```

Then create docs/adr/NNNN-$NAME.md with this template:
```markdown
# ADR-NNNN: <Title>
## Status: Proposed
## Date: <today>
## Context
<Why are we making this decision? What is the problem?>
## Decision
<What did we decide to do?>
## Consequences
### Positive
### Negative
### Risks
## Alternatives Considered
1. <Option> — rejected because…
```

Update Status to: Proposed | Accepted | Deprecated | Superseded
