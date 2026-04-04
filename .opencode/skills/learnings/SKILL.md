---
name: learnings
summary: "Project-specific learnings auto-promoted by Dreamer. Check before any new feature."
token_hint: full
---
# learnings/SKILL.md
# Production content from v3 (unchanged — proven in production).
# v5: summary frontmatter enables skill-router to load only the summary
#     when token_hint is 'summary_only', reducing token cost ~70% for
#     low-relevance context injections.
# Load via task-routing.json — do not read _index.md during implementation.
