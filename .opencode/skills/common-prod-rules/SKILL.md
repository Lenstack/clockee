---
name: common-prod-rules
summary: "Core production rules: no hardcoded secrets, no debug logs, all migrations additive, TDD required."
token_hint: full
---
# common-prod-rules/SKILL.md
# Production content from v3 (unchanged — proven in production).
# v5: summary frontmatter enables skill-router to load only the summary
#     when token_hint is 'summary_only', reducing token cost ~70% for
#     low-relevance context injections.
# Load via task-routing.json — do not read _index.md during implementation.
