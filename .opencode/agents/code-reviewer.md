---
description: Code quality reviewer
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
    
hidden: false
---
code-reviewer0
