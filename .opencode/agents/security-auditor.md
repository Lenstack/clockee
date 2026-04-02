---
description: Security auditor
mode: subagent
temperature: 0.1
max_steps: 6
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
security-auditor0
