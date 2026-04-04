---
name: shadcn-react
description: React 19 + Next.js App Router + shadcn/ui — micro-skill index (v5)
summary: "shadcn/ui patterns: forms (react-hook-form+zod), data lists (three-state), server components."
token_hint: summary_only
---
# React + shadcn/ui Micro-Skill Index

> **v5**: Agents read task-routing.json — never this file — during implementation.

| Micro-Skill File | When to load |
|-----------------|-------------|
| `form/golden.md`        | Forms (react-hook-form + zod + shadcn) |
| `list/golden.md`        | Data lists (three-state: loading/error/data) |
| `server-data/golden.md` | Server components + fetch patterns |

## Core Rules
- Server Components by default; `"use client"` only for interactive leaves
- Types from Encore-generated client ONLY — never invent interfaces
- Every data view: loading → error → empty → data states required
- No raw interactive HTML — shadcn/ui primitives only

## Learned in Production
(Auto-appended by Reflector/Dreamer)
