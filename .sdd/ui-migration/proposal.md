# Proposal: UI Migration from /old to /client

**Change Name:** ui-migration  
**Date:** 2026-04-10  
**Proposal Type:** Architecture Migration  
**Status:** Ready for Review

---

## Executive Summary

This proposal outlines a **phased, feature-based migration** of the UI codebase from `/old/src` (206 files) to `/client/src` (60 files). The migration follows **Clean Architecture principles** with a Netflix-inspired structure, separating presentation from business logic.

### Key Metrics

| Metric | Value |
|--------|-------|
| Files to Migrate | ~146 files |
| Placeholder Files to Create | ~60 files |
| Estimated Effort | 3-5 days |
| Migration Approach | Clean Architecture (Feature-based batching) |
| Risk Level | Low-Medium |

### Migration Principles

1. **UI Only:** No business logic migration - placeholder hooks/services for future backend
2. **Feature-Based Batching:** Group by user journey, not file type
3. **Independent Testability:** Each phase is independently testable
4. **Critical Paths First:** Authentication and core navigation before features
5. **Clean Separation:** components → containers → pages hierarchy

---

## Phased Implementation Plan

### Phase 1: Foundation ⭐⭐⭐ (Critical Priority)

**Goal:** Establish the structural foundation that all other phases depend on.

**Scope:**
- **Layouts (4 files):** `dashboard.tsx`, `settings.tsx`, `account.tsx`, `onboarding.tsx`
- **Core Business Components (~12 files):**
  - App shell: `app-header.tsx`, `app-sidebar.tsx`, `app-footer.tsx`, `app-logo.tsx`
  - Navigation: `app-dropdown.tsx`, `org-switcher.tsx`
  - Utilities: `mode-toggle.tsx`, `language-combobox.tsx`, `theme-provider.tsx`
  - Common: `custom-pagination.tsx`, `confim-dialog.tsx`, `custom-sheet.tsx`
- **Providers:** migrate/verify app providers
- **Base Contexts:** `current-org-context.tsx` (needed for org-switcher)

**Deliverables:**
- ✅ Working layout system with sidebar/header navigation
- ✅ Organization switcher functional (with mock data)
- ✅ Theme switching functional
- ✅ All downstream pages can import layouts

**Dependencies:** None (foundation layer)

**Success Criteria:**
- [ ] All 4 layouts render correctly with responsive behavior
- [ ] Sidebar navigation structure works across route groups
- [ ] Theme toggle persists across sessions
- [ ] Org switcher dropdown opens/closes correctly

**Estimated Effort:** 4-6 hours

---

### Phase 2: Authentication Flow ⭐⭐⭐ (Critical Priority)

**Goal:** Enable user authentication - the entry point for all protected routes.

**Scope:**
- **Auth Pages (5 files):** `sign-in.tsx`, `sign-up.tsx`, `verify-email.tsx`, `reset-password.tsx`, `2fa-verify.tsx`
- **Auth Forms (7 files):**
  - `credentials.tsx`, `sign-up.tsx`, `two-factor-verify.tsx`
  - `social.tsx`, `magic-link.tsx`, `forgot-password.tsx`, `reset-password.tsx`
- **Auth Context/Hooks (placeholders):**
  - `use-auth.ts` (placeholder with mock auth state)
  - `auth.store.ts` (placeholder Zustand store)
  - `auth.service.ts` (placeholder with mock functions)
- **Guards:** Auth guard for protected routes (placeholder)

**Deliverables:**
- ✅ Complete authentication UI flow
- ✅ All auth forms with validation UI
- ✅ Mock auth state for testing protected routes
- ✅ Route guards (UI-only, always pass in mock mode)

**Dependencies:** Phase 1 (layouts for auth page wrapper if needed)

**Success Criteria:**
- [ ] Sign-in form renders with all input fields
- [ ] Sign-up form renders with validation UI
- [ ] 2FA verification form renders
- [ ] Password reset flow UI complete
- [ ] Mock auth state allows testing protected routes

**Estimated Effort:** 4-6 hours

---

### Phase 3: Dashboard Core ⭐⭐⭐ (High Priority)

**Goal:** Migrate the main dashboard experience - the primary user interface after authentication.

**Scope:**
- **Dashboard Pages (13 files):**
  - `dashboard.tsx` (main overview)
  - `calendar.tsx`, `scheduling.tsx`
  - `conversations.tsx`
  - `payments.tsx`, `services.tsx`
  - `resources.tsx`, `locations.tsx`
  - `contacts.tsx`, `agents.tsx`, `agent.tsx`
  - `reviews.tsx`, `staff.tsx`, `waitlist.tsx`
- **Dashboard Containers (~8 files):**
  - `home/`: `hero.tsx`, `features.tsx`, `pricing.tsx`, `solution.tsx`
  - `conversations/`: `chat.tsx`
  - `agents/`: `agent-dropdown.tsx`
  - `contacts/`: `contact-dropdown.tsx`
- **Placeholder Hooks:**
  - `use-agents.ts`, `use-contacts.ts`, `use-conversations.ts`
  - `use-services.ts`, `use-scheduling.ts`, `use-payments.ts`
- **Placeholder Services:** Corresponding service files

**Deliverables:**
- ✅ All dashboard pages render with correct layout
- ✅ Dashboard containers compose correctly
- ✅ Mock data hooks return structured placeholder data
- ✅ Navigation between dashboard pages works

**Dependencies:** Phase 1 (layouts), Phase 2 (auth guard)

**Success Criteria:**
- [ ] All 13 dashboard pages load without errors
- [ ] Dashboard layout renders with sidebar navigation
- [ ] Chat container renders with message list UI
- [ ] All dropdown containers render correctly
- [ ] Mock data displays in tables/lists

**Estimated Effort:** 8-10 hours

---

### Phase 4: Settings & Account ⭐⭐ (Medium Priority)

**Goal:** Complete settings and account management UI - secondary but essential user flows.

**Scope:**
- **Settings Pages (8 files):**
  - `settings.tsx` (main settings)
  - `notifications.tsx`, `api-keys.tsx`
  - `members.tsx`, `branding.tsx`
  - `integrations.tsx`, `webhooks.tsx`, `billing.tsx`
- **Account Pages (4 files):**
  - `account.tsx`, `profile.tsx`
  - `notifications.tsx`, `security.tsx`
- **Settings Forms:**
  - `invite-member.tsx` (from forms/(settings))
- **Containers:**
  - `members/`: `member-dropdown.tsx`
  - `org-switcher/`: `org-switcher.tsx` (if not in Phase 1)

**Deliverables:**
- ✅ All settings pages render with correct layout
- ✅ Account management pages complete
- ✅ Member invitation form UI complete

**Dependencies:** Phase 1 (settings/account layouts), Phase 3 (member container)

**Success Criteria:**
- [ ] All 8 settings pages load without errors
- [ ] All 4 account pages load without errors
- [ ] Settings layout renders with tab navigation
- [ ] Account layout renders correctly
- [ ] Invite member form renders with all fields

**Estimated Effort:** 4-6 hours

---

### Phase 5: Onboarding Flow ⭐⭐ (Medium Priority)

**Goal:** Complete the onboarding user journey for new users.

**Scope:**
- **Onboarding Page (1 file):** `onboarding.tsx`
- **Onboarding Forms (3 files):**
  - `availability.tsx`, `business.tsx`, `services.tsx`
- **Onboarding Layout:** `onboarding.tsx` (from layouts)
- **Placeholder Hooks:**
  - `use-onboarding.ts`, `use-onboarding-step.ts`
- **Placeholder Store:**
  - `onboarding.store.ts`

**Deliverables:**
- ✅ Complete onboarding page with step progression UI
- ✅ All onboarding forms render correctly
- ✅ Multi-step form navigation works (UI-only)

**Dependencies:** Phase 1 (onboarding layout), Phase 2 (auth - onboarding is protected)

**Success Criteria:**
- [ ] Onboarding page renders with step indicator
- [ ] All 3 onboarding forms render with validation UI
- [ ] Step navigation works (next/previous buttons)
- [ ] Mock onboarding state tracks progress

**Estimated Effort:** 3-4 hours

---

### Phase 6: Organizations ⭐ (Lower Priority)

**Goal:** Organization management UI - multi-tenant features.

**Scope:**
- **Organization Pages (1 file):** `organizations.tsx`
- **Organization Forms (2 files):**
  - `create.tsx`, `update.tsx`
- **Containers:**
  - `org-switcher/`: `org-switcher.tsx` (if not already migrated)
- **Placeholder Hooks:**
  - `use-organizations.ts`
- **Placeholder Store:**
  - `organization.store.ts`

**Deliverables:**
- ✅ Organization list/management page
- ✅ Create/update organization forms
- ✅ Organization switcher functional

**Dependencies:** Phase 1 (layouts), Phase 2 (auth)

**Success Criteria:**
- [ ] Organizations page renders with list UI
- [ ] Create org form renders with all fields
- [ ] Update org form renders with all fields
- [ ] Org switcher shows mock organizations

**Estimated Effort:** 2-3 hours

---

### Phase 7: Business Features ⭐ (Lower Priority)

**Goal:** Complete remaining business-specific feature components.

**Scope:**
- **Remaining Containers (6 files):**
  - `scheduling/`: `schedule-dropdown.tsx`
  - `payments/`: `payment-dropdown.tsx`
  - `reviews/`: `review-dropdown.tsx`
  - `services/`: `service-dropdown.tsx`
  - `staff/`: `staff-dropdown.tsx`
- **Business Components (~8 files):**
  - `app-notifications.tsx`, `app-credits.tsx`, `app-banner.tsx`, `app-pricing.tsx`
  - `steps.tsx`, `progressive-blur.tsx`
  - `copy-button.tsx`, `infinite-slider.tsx`
- **Calendar/SaaS Components:**
  - All calendar components from `/old/src/components/calendar/`
  - All SaaS components from `/old/src/components/saas/`
- **Skeleton Components:**
  - All loading skeleton components

**Deliverables:**
- ✅ All dropdown containers for business features
- ✅ All app-level business components
- ✅ Loading states (skeletons) for async UI

**Dependencies:** Phase 3 (dashboard pages that use these)

**Success Criteria:**
- [ ] All dropdown containers render correctly
- [ ] All business components render without errors
- [ ] Skeleton loaders display correctly
- [ ] Calendar components render with mock events

**Estimated Effort:** 3-4 hours

---

### Phase 8: Remaining Placeholders & Cleanup ⭐ (Low Priority)

**Goal:** Complete all placeholder files and perform final cleanup.

**Scope:**
- **Remaining Hooks (6 files):**
  - `use-subscribe.ts`, `use-notifications.ts`
  - `use-sse.ts`, `use-me.ts`, `use-session.ts`
  - `use-search-param.ts`, `use-tab-param.ts`
- **Remaining Stores (2 files):**
  - `pricing.store.ts`, `sidebar.store.ts`, `subscription.store.ts`
- **Remaining Services (~6 files):**
  - `members.service.ts`, `reviews.service.ts`
  - `staff.service.ts`, `scheduling.service.ts`
  - (Other service stubs as needed)
- **Contexts (2 files):**
  - `subscription-context.tsx`, `feature-gate-context.tsx`
- **Public/Not-Found Pages:**
  - `home.tsx` (public landing page)
  - `not-found.tsx` (404 page)
- **Final cleanup:** Import path verification, unused code removal

**Deliverables:**
- ✅ All placeholder hooks with mock return values
- ✅ All placeholder stores with initial state
- ✅ All placeholder services with mock functions
- ✅ Contexts for feature gating and subscriptions
- ✅ Public pages complete

**Dependencies:** All previous phases

**Success Criteria:**
- [ ] All 17 hooks exist (16 placeholders + use-mobile.ts)
- [ ] All 6 stores exist with initial state
- [ ] All 10 services exist with stub functions
- [ ] All 3 contexts exist
- [ ] Public home page renders
- [ ] 404 page renders
- [ ] No import errors in entire codebase
- [ ] TypeScript compiles without errors

**Estimated Effort:** 4-6 hours

---

## Dependencies Map

```
┌─────────────────────────────────────────────────────────────┐
│                    PHASE 1: Foundation                       │
│  Layouts, Core Components, Providers, Base Contexts          │
│  (4 layouts, ~12 components)                                 │
└─────────────────────────────────────────────────────────────┘
                              │
            ┌─────────────────┼─────────────────┐
            │                 │                 │
            ▼                 ▼                 │
┌───────────────────┐ ┌───────────────────┐     │
│  PHASE 2: Auth    │ │  PHASE 6: Orgs    │     │
│  Auth pages/forms │ │  Org pages/forms  │     │
│  Auth hooks/stores│ │  Org hooks/stores │     │
└───────────────────┘ └───────────────────┘     │
            │                 │                 │
            │                 ▼                 │
            │        ┌───────────────────┐     │
            │        │  PHASE 3: Dashboard│◄────┘
            │        │  13 pages, 8 ctrs  │
            │        │  Feature hooks     │
            │        └───────────────────┘
            │                 │
            │    ┌────────────┼────────────┐
            │    │            │            │
            ▼    ▼            ▼            │
┌───────────────────┐ ┌───────────────────┐ │
│  PHASE 4: Settings│ │  PHASE 5: Onboard │ │
│  8 settings pages │ │  1 page, 3 forms  │ │
│  4 account pages  │ │  Onboard hooks    │ │
│  Member form      │ │  Onboard store    │ │
└───────────────────┘ └───────────────────┘ │
                              │             │
                              ▼             │
                    ┌───────────────────┐   │
                    │  PHASE 7: Features│◄──┘
                    │  Dropdown ctrs    │
                    │  Business comp    │
                    │  Calendars/SaaS   │
                    └───────────────────┘
                              │
                              ▼
                    ┌───────────────────┐
                    │  PHASE 8: Cleanup │
                    │  Remaining hooks  │
                    │  Remaining stores │
                    │  Contexts         │
                    │  Public pages     │
                    └───────────────────┘
```

### Critical Path

```
Phase 1 (Foundation) 
    → Phase 2 (Auth) 
    → Phase 3 (Dashboard) 
    → Phase 7 (Business Features)
```

**Total Critical Path Effort:** ~20-24 hours

### Parallel Execution Opportunities

- Phase 4 (Settings) and Phase 5 (Onboarding) can run in parallel after Phase 3
- Phase 6 (Organizations) can start after Phase 1 (minimal dependencies)
- Phase 8 (Placeholders) can be started incrementally during any phase

---

## Risk Mitigation Strategies

### Risk 1: Logic Leakage in UI Components

**Risk:** Some components in `/old` contain business logic (API calls, complex state) that should not be migrated.

**Mitigation:**
- Pre-migration audit: grep for `fetch`, `axios`, `api`, `useQuery`, `useMutation`
- Create migration checklist per component with "logic detected" flag
- Extract logic to placeholder services during migration
- Document any logic found for future implementation

**Detection Script:**
```bash
# Find components with API calls
grep -r "fetch\|axios\|api\." old/src --include="*.tsx" --include="*.ts"
```

---

### Risk 2: Import Path Breakage

**Risk:** Different alias configuration between `/old` and `/client`.

**Mitigation:**
- Compare `tsconfig.json` path mappings before migration
- Create import mapping document: `@/` → `client/src/`
- Use VSCode multi-cursor replace for batch import updates
- Run `tsc --noEmit` after each phase to catch errors early

**Pre-Migration Checklist:**
- [ ] Verify `@/` alias points to `client/src/`
- [ ] Verify all sub-aliases (`@/components`, `@/pages`, etc.)
- [ ] Document any differences from `/old` configuration

---

### Risk 3: Styling/Tailwind Conflicts

**Risk:** TailwindCSS 4 configuration differences cause styling issues.

**Mitigation:**
- Compare `tailwind.config.js` between `/old` and `/client`
- Compare global CSS (`globals.css`) for custom utilities
- Test each migrated component visually after migration
- Create visual regression checklist per phase

**Pre-Migration Checklist:**
- [ ] Sync Tailwind config (plugins, theme extensions)
- [ ] Sync global CSS (custom utilities, CSS variables)
- [ ] Verify shadcn component styles match between old/client

---

### Risk 4: Route Group Structure Mismatch

**Risk:** Route groups `(auth)`, `(protected)`, etc. don't match between old/client.

**Mitigation:**
- Map exact route structure before migration
- Create route mapping document
- Verify route group folder names match exactly
- Test each route after page migration

**Route Mapping:**
```
old/src/pages/(auth)/     →  client/src/pages/(auth)/
old/src/pages/(protected)/(dashboard)/  →  client/src/pages/(protected)/(dashboard)/
... (verify all route groups match)
```

---

### Risk 5: Dependency Version Mismatch

**Risk:** Different npm package versions cause runtime errors.

**Mitigation:**
- Compare `package.json` dependencies before migration
- Identify key UI libraries: React, shadcn/ui, Zustand, etc.
- Update `/client` dependencies to match `/old` if needed
- Run `npm install` and verify no peer dependency warnings

**Pre-Migration Checklist:**
- [ ] Compare React versions
- [ ] Compare shadcn/ui dependencies
- [ ] Compare Zustand version
- [ ] Compare TypeScript version

---

## Timeline & Milestones

### Recommended Timeline (Sequential)

| Phase | Duration | Cumulative | Milestone |
|-------|----------|------------|-----------|
| Phase 1: Foundation | 4-6h | 4-6h | ✅ Layout system working |
| Phase 2: Authentication | 4-6h | 8-12h | ✅ Auth flow complete |
| Phase 3: Dashboard | 8-10h | 16-22h | ✅ Core app UI complete |
| Phase 4: Settings | 4-6h | 20-28h | ✅ Settings UI complete |
| Phase 5: Onboarding | 3-4h | 23-32h | ✅ Onboarding flow complete |
| Phase 6: Organizations | 2-3h | 25-35h | ✅ Org management complete |
| Phase 7: Features | 3-4h | 28-39h | ✅ All features complete |
| Phase 8: Cleanup | 4-6h | 32-45h | ✅ Migration complete |

**Total Estimated Effort:** 32-45 hours (4-6 working days)

### Accelerated Timeline (Parallel Teams)

With 2 developers working in parallel:

| Developer A | Developer B |
|-------------|-------------|
| Phase 1 (Foundation) | - |
| Phase 2 (Auth) | Phase 6 (Orgs) |
| Phase 3 (Dashboard) | Phase 5 (Onboarding) |
| Phase 4 (Settings) | Phase 7 (Features) |
| Phase 8 (Cleanup) together | |

**Accelerated Timeline:** 2-3 days with 2 developers

---

## Success Criteria (Overall)

### Functional Criteria

- [ ] All 30 pages render without errors
- [ ] All 16 containers render and compose correctly
- [ ] All 14 forms render with validation UI
- [ ] All 4 layouts render with correct structure
- [ ] All 20+ business components render
- [ ] All 3 contexts provide expected values
- [ ] Navigation works across all route groups
- [ ] No console errors in browser

### Code Quality Criteria

- [ ] TypeScript compiles with zero errors
- [ ] ESLint passes with zero errors
- [ ] No import path errors
- [ ] Component structure follows Netflix pattern
- [ ] Placeholder hooks return typed mock data
- [ ] Placeholder stores have proper Zustand types
- [ ] Placeholder services have typed function signatures

### Architecture Criteria

- [ ] Clear separation: components → containers → pages
- [ ] No business logic in migrated UI components
- [ ] All API calls extracted to placeholder services
- [ ] All state management in placeholder hooks/stores
- [ ] Reusable components in `/components/business/`
- [ ] Feature components in `/containers/`
- [ ] Route components in `/pages/`

---

## Post-Migration Validation

### Automated Checks

```bash
# TypeScript compilation
npm run type-check

# ESLint
npm run lint

# Build
npm run build

# Test (if tests exist)
npm run test
```

### Manual Checklist

- [ ] Sign-in flow works (with mock auth)
- [ ] Dashboard navigation works
- [ ] Settings pages accessible
- [ ] Onboarding flow navigable
- [ ] Organization switcher works
- [ ] All dropdowns open/close
- [ ] Theme toggle persists
- [ ] 404 page renders on invalid route

---

## Recommendation

**Proceed with 8-phase, feature-based migration approach.**

### Why This Approach:

1. **Risk Distribution:** Small, testable phases reduce blast radius
2. **Early Wins:** Critical paths (auth, dashboard) done first
3. **Flexibility:** Phases can be reprioritized based on business needs
4. **Parallelizable:** Multiple developers can work on independent phases
5. **Rollback Safe:** Each phase is independently testable before proceeding

### Next Steps:

1. **Review & Approve:** Stakeholder review of this proposal
2. **sdd-spec:** Create detailed specifications for each phase
3. **sdd-design:** Create technical architecture document with patterns
4. **sdd-tasks:** Break into granular implementation tasks
5. **sdd-apply:** Execute migration phase by phase

---

## Appendix: File Distribution by Phase

### Phase 1: Foundation (17 files)
- 4 layouts
- ~12 business components
- 1 context (current-org)

### Phase 2: Authentication (13 files)
- 5 pages
- 7 forms
- 1 hook (use-auth)
- 1 store (auth.store)
- 1 service (auth.service)

### Phase 3: Dashboard (26 files)
- 13 pages
- 8 containers
- 5 hooks (agents, contacts, conversations, services, scheduling)
- 5 services

### Phase 4: Settings & Account (14 files)
- 12 pages (8 settings + 4 account)
- 1 form (invite-member)
- 1 container (member-dropdown)

### Phase 5: Onboarding (7 files)
- 1 page
- 3 forms
- 2 hooks (onboarding, onboarding-step)
- 1 store

### Phase 6: Organizations (6 files)
- 1 page
- 2 forms
- 1 hook (organizations)
- 1 store
- 1 service

### Phase 7: Business Features (20 files)
- 5 containers (dropdowns)
- 8 business components
- ~7 calendar/saas/skeleton components

### Phase 8: Placeholders & Cleanup (22 files)
- 6 hooks
- 2 stores
- 6 services
- 2 contexts
- 2 pages (home, not-found)
- Cleanup tasks

---

**Proposal Complete** ✅

**Ready for:** Spec Phase (sdd-spec)
