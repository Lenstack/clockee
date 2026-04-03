---
name: shadcn-react
description: React 19 + Next.js App Router + shadcn/ui – micro-skill index
compatibility: opencode
metadata:
  audience: frontend-developers
  workflow: frontend
  tags: [react, nextjs, shadcn, typescript, tailwind]
---

# React + shadcn/ui Skill — Micro-Skill Index (ⓑ Context Router)

Agents: do NOT load this entire directory. Load ONLY the micro-skill you need.

| Micro-Skill File | When to load |
|-----------------|-------------|
| `form/golden.md` | Building forms (react-hook-form + zod + shadcn) |
| `list/golden.md` | Building data lists (three-state: loading/error/empty/data) |
| `server-data/golden.md` | Server components with fetch + revalidate |

## Core Rules (always apply)
- Server Components by default. shadcn/ui exclusively.
- Contract types from Encore-generated client ONLY.
- Every data view: loading → error → empty → data states.
- No raw `<button>`, `<input>`, `<select>`, `<textarea>` elements.

## Learned in Production
(Auto-updated by Reflector and Dreamer agents)
