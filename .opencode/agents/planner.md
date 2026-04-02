---
description: Task planner & requirements expert
mode: subagent
temperature: 0.1
max_steps: 7
tools:
  read: true
  write: false
  edit: false
  bash: false
  skill: true
permission:
  bash: ask
  task:
    "*": deny
    architect: allow
hidden: false
---
planner0
