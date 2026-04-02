---
description: Production orchestrator for Go + Encore + React + shadcn
mode: primary
temperature: 0.1
max_steps: 18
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
    "planner": "allow", "architect": "allow", "go-encore-backend": "allow", "react-shadcn-frontend": "allow", "code-reviewer": "ask", "tester": "ask", "security-auditor": "ask", "deployer": "ask", "documentation": "ask", "reflector": "allow"
hidden: false
---
orchestrator0
