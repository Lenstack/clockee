---
description: Deployment planner
mode: subagent
temperature: 0.1
max_steps: 5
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
deployer0
