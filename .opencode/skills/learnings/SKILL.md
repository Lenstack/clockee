---
name: learnings
description: Continuous learning log – auto-updated by Reflector and Dreamer agents
compatibility: opencode
metadata:
  audience: developers
  workflow: learning
  tags: [learnings, retrospective, continuous-improvement]
---

# Continuous Learnings Log

This file is written by the Reflector agent after each completed task
and synthesised by the Dreamer agent after every 3+ sessions.

## Format
Each entry:
```
### [DATE] <Session title>
**What**: <what was built>
**Lesson**: <what was learned>
**Evidence**: <why this matters>
**Impact**: skill file updated | pattern added | anti-pattern flagged
```

## Log

### 2026-04-02 Subscriptions Production-Ready
**What**: Implemented production-ready subscriptions microservice with event publishing (lifecycle events to PaymentEventTopic), event consuming (SchedulingEventTopic for real-time usage tracking), pause/resume endpoints, feature availability checks, and comprehensive audit logging.

**Lesson**: Encore secrets pattern consistency, goroutine context leak prevention, and event-driven inter-service communication via pub/sub are critical patterns.

**Evidence**: 
- Found that `var secrets struct { ... }` pattern works consistently (same as auth service)
- Goroutine context issue required switching to `context.Background()` with timeout
- Pub/sub for inter-service communication (subscriptions <-> payments, scheduling <-> subscriptions) is correct pattern

**Impact**: skill:encore-go updated with 4 new production lessons

