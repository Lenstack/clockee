# Implementation Tasks: UI Migration

**Change:** ui-migration  
**Status:** Ready for Implementation  
**Topic Key:** sdd/ui-migration/tasks  
**Created:** 2026-04-10  
**Total Tasks:** 74 tasks across 8 phases

---

## Executive Summary

| Phase | Name | Tasks | Est. Hours | Dependencies | Status |
|-------|------|-------|------------|--------------|--------|
| 1 | Foundation | 12 | 16h | None | 🔲 Not Started |
| 2 | Authentication | 10 | 12h | Phase 1 | 🔲 Not Started |
| 3 | Dashboard Core | 11 | 14h | Phase 1, 2 | 🔲 Not Started |
| 4 | Settings & Account | 6 | 8h | Phase 1 | 🔲 Not Started |
| 5 | Onboarding | 6 | 8h | Phase 1, 2 | 🔲 Not Started |
| 6 | Organizations | 6 | 7h | Phase 1, 2 | 🔲 Not Started |
| 7 | Business Features | 11 | 14h | Phase 3 | 🔲 Not Started |
| 8 | Placeholders & Cleanup | 12 | 12h | All phases | 🔲 Not Started |
| **TOTAL** | **All Phases** | **74** | **91h** | — | — |

**Critical Path:** Phase 1 → Phase 2 → Phase 3 → Phase 7 (56 hours minimum)  
**Parallel Opportunities:** Phases 4, 5, 6 can run concurrent with Phase 3

---

## Phase 1: Foundation (12 tasks, 16 hours)

### 1.1 Layouts - Core Structure (4 tasks, 4h)

- [ ] **P1-T01:** Create dashboard layout with sidebar placeholder (1h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/layouts/dashboard-layout.tsx`
  - Validation: Layout renders with sidebar region (can be empty), passes tsc
  - Notes: Use placeholder `<aside>` for sidebar, `<Outlet />` for content

- [ ] **P1-T02:** Create settings layout with tab navigation (1h) - **Priority: Critical**
  - Depends on: P1-T01
  - Files: `client/src/layouts/settings-layout.tsx`
  - Validation: Layout renders with tab container, active tab state works
  - Notes: Use useState for active tab, mock tab list

- [ ] **P1-T03:** Create account layout with profile navigation (1h) - **Priority: High**
  - Depends on: P1-T01
  - Files: `client/src/layouts/account-layout.tsx`
  - Validation: Layout renders with profile nav sidebar
  - Notes: Similar to settings layout, different nav structure

- [ ] **P1-T04:** Create onboarding layout with step indicator (1h) - **Priority: High**
  - Depends on: P1-T01
  - Files: `client/src/layouts/onboarding-layout.tsx`
  - Validation: Layout renders with step progress bar at top
  - Notes: Props: currentStep, totalSteps

### 1.2 Core Business Components (6 tasks, 6h)

- [ ] **P1-T05:** Create AppLogo component (0.5h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/components/business/app-logo.tsx`
  - Validation: Renders SVG logo, accepts className prop
  - Notes: Simple SVG or placeholder div

- [ ] **P1-T06:** Create AppHeader component (1h) - **Priority: Critical**
  - Depends on: P1-T05
  - Files: `client/src/components/business/app-header.tsx`
  - Validation: Renders with logo, nav links placeholder, user actions
  - Notes: Use mock user menu

- [ ] **P1-T07:** Create AppSidebar component (1h) - **Priority: Critical**
  - Depends on: P1-T06
  - Files: `client/src/components/business/app-sidebar.tsx`
  - Validation: Renders collapsible nav menu with route groups
  - Notes: Mock nav items from routes.ts

- [ ] **P1-T08:** Create AppDropdown wrapper component (1h) - **Priority: High**
  - Depends on: P1-T05
  - Files: `client/src/components/business/app-dropdown.tsx`
  - Validation: Renders trigger and dropdown content, opens/closes on click
  - Notes: Use shadcn DropdownMenu or custom

- [ ] **P1-T09:** Create OrgSwitcher component (1h) - **Priority: High**
  - Depends on: P1-T08, P1-T10
  - Files: `client/src/components/business/org-switcher.tsx`
  - Validation: Opens dropdown with 3+ mock orgs, selection updates context
  - Notes: Uses current-org-context

- [ ] **P1-T10:** Create CurrentOrgContext provider (1h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/contexts/current-org-context.tsx`
  - Validation: Provider wraps app, context returns mock org data
  - Notes: Mock 2-3 organizations, switchOrg function

- [ ] **P1-T11:** Create ThemeProvider and ModeToggle (1h) - **Priority: High**
  - Depends on: None
  - Files: `client/src/components/business/theme-provider.tsx`, `mode-toggle.tsx`
  - Validation: Theme persists to localStorage, toggle switches modes
  - Notes: Use next-themes or custom implementation

- [ ] **P1-T12:** Create utility components (1.5h) - **Priority: Medium**
  - Depends on: None
  - Files: `custom-pagination.tsx`, `confirm-dialog.tsx`, `custom-sheet.tsx`
  - Validation: All three components render with mock states
  - Notes: Pagination (prev/next), Dialog (open/close), Sheet (slide-in)

### 1.3 Phase 1 Validation

- [ ] **P1-VAL:** Phase 1 validation checkpoint (1h) - **Priority: Critical**
  - Depends on: P1-T01 through P1-T12
  - Validation:
    - Run `tsc --noEmit` - zero errors
    - Run `npm run lint` - zero errors
    - Start dev server, verify all layouts render
    - Verify theme toggle persists
    - Verify org switcher opens with mock data
  - Files: All Phase 1 files

---

## Phase 2: Authentication Flow (10 tasks, 12 hours)

### 2.1 Auth Placeholders (4 tasks, 4h)

- [ ] **P2-T01:** Create auth store with Nanostores (1h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/stores/auth.store.ts`
  - Validation: Store initializes, exports $auth, $isAuthenticated, setAuth, clearAuth
  - Notes: Use persistentAtom, mock user object

- [ ] **P2-T02:** Create auth service with stub functions (1h) - **Priority: Critical**
  - Depends on: P2-T01
  - Files: `client/src/services/auth.service.ts`
  - Validation: Exports signIn, signUp, signOut, forgotPassword (all async, return mock)
  - Notes: All functions have typed signatures, TODO comments

- [ ] **P2-T03:** Create useAuth hook (1h) - **Priority: Critical**
  - Depends on: P2-T01, P2-T02
  - Files: `client/src/hooks/use-auth.ts`
  - Validation: Returns { user, isAuthenticated, isLoading, signIn, signOut }
  - Notes: Subscribe to auth store, mock loading state

- [ ] **P2-T04:** Create AuthGuard component (1h) - **Priority: High**
  - Depends on: P2-T03
  - Files: `client/src/guards/auth-guard.tsx`
  - Validation: Guards protect routes, mock mode allows passage
  - Notes: Check $isAuthenticated, redirect to sign-in if needed

### 2.2 Auth Forms (3 tasks, 4h)

- [ ] **P2-T05:** Create credentials sign-in form (1.5h) - **Priority: Critical**
  - Depends on: P2-T03
  - Files: `client/src/forms/auth/credentials-form.tsx`
  - Validation: Email/password inputs, validation errors, submit handler
  - Notes: React Hook Form + Zod, mock onSubmit

- [ ] **P2-T06:** Create sign-up form (1.5h) - **Priority: High**
  - Depends on: P2-T03, P2-T05
  - Files: `client/src/forms/auth/sign-up-form.tsx`
  - Validation: Name/email/password/confirm, password match validation
  - Notes: React Hook Form + Zod, terms checkbox

- [ ] **P2-T07:** Create additional auth forms (1h) - **Priority: Medium**
  - Depends on: P2-T03
  - Files: `two-factor-verify-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx`
  - Validation: All forms render with proper inputs and validation
  - Notes: 2FA (6-digit code), Forgot (email), Reset (new password)

### 2.3 Auth Pages (2 tasks, 3h)

- [ ] **P2-T08:** Create sign-in and sign-up pages (1.5h) - **Priority: Critical**
  - Depends on: P2-T05, P2-T06
  - Files: `client/src/pages/(auth)/sign-in.tsx`, `sign-up.tsx`
  - Validation: Pages render with forms, social login buttons visible
  - Notes: Compose forms + layout, social buttons (Google, Apple, Microsoft)

- [ ] **P2-T09:** Create remaining auth pages (1.5h) - **Priority: High**
  - Depends on: P2-T07
  - Files: `verify-email.tsx`, `reset-password.tsx`, `2fa-verify.tsx`
  - Validation: All pages render with correct content
  - Notes: verify-email (check inbox CTA), reset (form), 2fa (code input)

### 2.4 Phase 2 Validation

- [ ] **P2-VAL:** Phase 2 validation checkpoint (1h) - **Priority: Critical**
  - Depends on: P2-T01 through P2-T09
  - Validation:
    - Run `tsc --noEmit` - zero errors
    - Navigate to /auth/sign-in - form renders
    - Submit form (mock) - shows loading state
    - Navigate to protected route - auth guard allows (mock mode)
  - Files: All Phase 2 files

---

## Phase 3: Dashboard Core (11 tasks, 14 hours)

### 3.1 Dashboard Placeholders - Hooks (3 tasks, 3h)

- [ ] **P3-T01:** Create useAgents and agents service (1h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/hooks/use-agents.ts`, `services/agents.service.ts`
  - Validation: Hook returns { data: Agent[], isLoading, error }, service has getAgents, getAgentById
  - Notes: Mock 3-5 agents, use TanStack Query pattern

- [ ] **P3-T02:** Create useConversations and conversations service (1h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/hooks/use-conversations.ts`, `services/conversations.service.ts`
  - Validation: Hook returns conversations list, service has CRUD stubs
  - Notes: Mock conversations with messages array

- [ ] **P3-T03:** Create dashboard data hooks (1h) - **Priority: High**
  - Depends on: None
  - Files: `use-dashboard-stats.ts`, `use-scheduling.ts`, `use-services.ts`, `use-payments.ts`
  - Validation: All hooks return typed mock data structures
  - Notes: Stats (totalConversations, activeAgents), Scheduling (slots), Services (list), Payments (transactions)

### 3.2 Dashboard Containers (3 tasks, 4h)

- [ ] **P3-T04:** Create home containers (1.5h) - **Priority: High**
  - Depends on: None
  - Files: `client/src/containers/home/hero.tsx`, `features.tsx`, `pricing.tsx`, `solution.tsx`
  - Validation: All containers render with mock content
  - Notes: Landing page sections, compose business components

- [ ] **P3-T05:** Create chat container (1h) - **Priority: Critical**
  - Depends on: P3-T02
  - Files: `client/src/containers/conversations/chat-container.tsx`
  - Validation: Renders Chat component with mock messages, handles loading/error
  - Notes: useConversations hook, Skeleton loaders

- [ ] **P3-T06:** Create dropdown containers (1.5h) - **Priority: High**
  - Depends on: P3-T01
  - Files: `agent-dropdown-container.tsx`, `contact-dropdown-container.tsx`
  - Validation: Dropdowns open with agent/contact lists
  - Notes: useAgents/useContacts hooks, searchable dropdowns

### 3.3 Dashboard Pages (4 tasks, 6h)

- [ ] **P3-T07:** Create main dashboard page (1.5h) - **Priority: Critical**
  - Depends on: P3-T03, P3-T05
  - Files: `client/src/pages/(protected)/(dashboard)/dashboard.tsx`
  - Validation: Renders with stats cards, activity feed, uses dashboard layout
  - Notes: StatsContainer, ActivityContainer composition

- [ ] **P3-T08:** Create calendar and scheduling pages (1.5h) - **Priority: High**
  - Depends on: P3-T03
  - Files: `calendar.tsx`, `scheduling.tsx`
  - Validation: Calendar renders with mock events, scheduling shows availability
  - Notes: Calendar uses fullcalendar or custom grid

- [ ] **P3-T09:** Create conversations and agents pages (1.5h) - **Priority: High**
  - Depends on: P3-T01, P3-T02, P3-T06
  - Files: `conversations.tsx`, `agents.tsx`, `agent.tsx`
  - Validation: Conversations shows chat list, agents shows agent table
  - Notes: Agent detail page with params

- [ ] **P3-T10:** Create remaining dashboard pages (1.5h) - **Priority: Medium**
  - Depends on: P3-T03
  - Files: `payments.tsx`, `services.tsx`, `resources.tsx`, `locations.tsx`, `contacts.tsx`, `reviews.tsx`, `staff.tsx`, `waitlist.tsx`
  - Validation: All pages render without errors
  - Notes: Table/list views with mock data

### 3.4 Phase 3 Validation

- [ ] **P3-VAL:** Phase 3 validation checkpoint (1h) - **Priority: Critical**
  - Depends on: P3-T01 through P3-T10
  - Validation:
    - Navigate to /:org/dashboard - renders with mock stats
    - Navigate to /:org/conversations - chat renders
    - Navigate to /:org/agents - agent table renders
    - All sidebar navigation links work
  - Files: All Phase 3 files

---

## Phase 4: Settings & Account (6 tasks, 8 hours)

### 4.1 Settings Pages (2 tasks, 3h)

- [ ] **P4-T01:** Create main settings pages (2h) - **Priority: High**
  - Depends on: P1-T02 (settings layout)
  - Files: `settings.tsx`, `notifications.tsx`, `api-keys.tsx`, `branding.tsx`
  - Validation: All pages render with settings layout and tab navigation
  - Notes: Settings (categories), Notifications (toggles), API keys (list), Branding (upload)

- [ ] **P4-T02:** Create advanced settings pages (1h) - **Priority: Medium**
  - Depends on: P1-T02
  - Files: `members.tsx`, `integrations.tsx`, `webhooks.tsx`, `billing.tsx`
  - Validation: All pages render without errors
  - Notes: Members (team table), Integrations (cards), Webhooks (list), Billing (invoice history)

### 4.2 Account Pages (2 tasks, 2h)

- [ ] **P4-T03:** Create account and profile pages (1h) - **Priority: High**
  - Depends on: P1-T03 (account layout)
  - Files: `account.tsx`, `profile.tsx`
  - Validation: Account shows sections, profile shows editable form
  - Notes: Profile form with user data from auth store

- [ ] **P4-T04:** Create account sub-pages (1h) - **Priority: Medium**
  - Depends on: P1-T03
  - Files: `account/notifications.tsx`, `security.tsx`
  - Validation: Notifications (toggles), Security (password change, 2FA)
  - Notes: Mock forms, no real API calls

### 4.3 Settings Forms (1 task, 2h)

- [ ] **P4-T05:** Create invite member form (2h) - **Priority: High**
  - Depends on: P4-T02
  - Files: `client/src/forms/settings/invite-member-form.tsx`
  - Validation: Form with email input, role selector, validation, submit handler
  - Notes: React Hook Form + Zod, modal/dialog integration

### 4.4 Phase 4 Validation

- [ ] **P4-VAL:** Phase 4 validation checkpoint (1h) - **Priority: Critical**
  - Depends on: P4-T01 through P4-T05
  - Validation:
    - Navigate to /:org/settings - tabs work
    - Open invite member form - renders correctly
    - Navigate to /account/profile - form shows user data
  - Files: All Phase 4 files

---

## Phase 5: Onboarding Flow (6 tasks, 8 hours)

### 5.1 Onboarding Placeholders (2 tasks, 2h)

- [ ] **P5-T01:** Create onboarding store and hooks (1h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/stores/onboarding.store.ts`, `hooks/use-onboarding.ts`, `hooks/use-onboarding-step.ts`
  - Validation: Store tracks currentStep, data; hooks provide step navigation
  - Notes: Steps array, goToStep, nextStep, prevStep, completeStep

- [ ] **P5-T02:** Create onboarding page (1h) - **Priority: Critical**
  - Depends on: P5-T01, P1-T04 (onboarding layout)
  - Files: `client/src/pages/(protected)/(onboarding)/onboarding.tsx`
  - Validation: Renders with step indicator, dynamic form content based on step
  - Notes: Switch statement for step content

### 5.2 Onboarding Forms (3 tasks, 5h)

- [ ] **P5-T03:** Create availability form (2h) - **Priority: High**
  - Depends on: P5-T01
  - Files: `client/src/forms/onboarding/availability-form.tsx`
  - Validation: Schedule grid (days/hours), selection works, validation for required slots
  - Notes: Complex form, array of schedules, React Hook Form

- [ ] **P5-T04:** Create business info form (2h) - **Priority: High**
  - Depends on: P5-T01
  - Files: `client/src/forms/onboarding/business-form.tsx`
  - Validation: Business name, industry, size, description inputs with validation
  - Notes: Standard form fields, Zod schema

- [ ] **P5-T05:** Create services selection form (1h) - **Priority: Medium**
  - Depends on: P5-T01
  - Files: `client/src/forms/onboarding/services-form.tsx`
  - Validation: Multi-select or checklist of services
  - Notes: Checkbox group or multi-select component

### 5.3 Phase 5 Validation

- [ ] **P5-VAL:** Phase 5 validation checkpoint (1h) - **Priority: Critical**
  - Depends on: P5-T01 through P5-T05
  - Validation:
    - Navigate to onboarding - step 1 shows
    - Fill step 1, click Next - step 2 shows, data persists
    - Click Previous - step 1 data preserved
    - Complete all steps - success message shows
  - Files: All Phase 5 files

---

## Phase 6: Organizations (6 tasks, 7 hours)

### 6.1 Organization Placeholders (2 tasks, 2h)

- [ ] **P6-T01:** Create organizations store and service (1h) - **Priority: Critical**
  - Depends on: None
  - Files: `client/src/stores/organization.store.ts`, `services/organizations.service.ts`
  - Validation: Store has currentOrg, organizations array; service has CRUD stubs
  - Notes: Similar to auth store, org-specific methods

- [ ] **P6-T02:** Create useOrganizations hook (1h) - **Priority: Critical**
  - Depends on: P6-T01
  - Files: `client/src/hooks/use-organizations.ts`
  - Validation: Returns { data: Org[], isLoading, createOrg, updateOrg }
  - Notes: Subscribe to organization store

### 6.2 Organization Pages (2 tasks, 3h)

- [ ] **P6-T03:** Create organizations list page (1.5h) - **Priority: High**
  - Depends on: P6-T02
  - Files: `client/src/pages/(protected)/(organizations)/organizations.tsx`
  - Validation: Displays cards/table of orgs, create button visible
  - Notes: Map through mock orgs, organization cards

- [ ] **P6-T04:** Create organization forms (1.5h) - **Priority: High**
  - Depends on: P6-T02
  - Files: `client/src/forms/organizations/create-form.tsx`, `update-form.tsx`
  - Validation: Create form (name, description, logo), Update form (editable)
  - Notes: React Hook Form, modal integration

### 6.3 Organization Integration (1 task, 1h)

- [ ] **P6-T05:** Integrate org switcher with org store (1h) - **Priority: Critical**
  - Depends on: P6-T01, P1-T09 (OrgSwitcher)
  - Files: `client/src/components/business/org-switcher.tsx` (update)
  - Validation: Switcher shows orgs from store, switching updates currentOrg
  - Notes: Connect to useOrganizations hook

### 6.4 Phase 6 Validation

- [ ] **P6-VAL:** Phase 6 validation checkpoint (1h) - **Priority: Critical**
  - Depends on: P6-T01 through P6-T05
  - Validation:
    - Navigate to /organizations - list renders
    - Click create - form modal opens
    - Use org switcher - orgs from store display
    - Switch org - currentOrg updates
  - Files: All Phase 6 files

---

## Phase 7: Business Features (11 tasks, 14 hours)

### 7.1 Dropdown Containers (2 tasks, 3h)

- [ ] **P7-T01:** Create scheduling/payment dropdown containers (1.5h) - **Priority: High**
  - Depends on: P3-T03 (hooks)
  - Files: `schedule-dropdown-container.tsx`, `payment-dropdown-container.tsx`
  - Validation: Dropdowns open with relevant options, selection works
  - Notes: useScheduling, usePayments hooks

- [ ] **P7-T02:** Create review/service/staff dropdown containers (1.5h) - **Priority: Medium**
  - Depends on: P7-T01
  - Files: `review-dropdown-container.tsx`, `service-dropdown-container.tsx`, `staff-dropdown-container.tsx`
  - Validation: All dropdowns render with mock data
  - Notes: Each uses corresponding hook

### 7.2 Business Components (3 tasks, 4h)

- [ ] **P7-T03:** Create app UI components (1.5h) - **Priority: High**
  - Depends on: P1-T06 (AppHeader)
  - Files: `app-notifications.tsx`, `app-credits.tsx`, `app-banner.tsx`, `app-pricing.tsx`
  - Validation: All components render with mock data
  - Notes: Notifications (bell icon), Credits (display), Banner (promo), Pricing (card)

- [ ] **P7-T04:** Create utility business components (1.5h) - **Priority: High**
  - Depends on: None
  - Files: `steps.tsx`, `progressive-blur.tsx`, `copy-button.tsx`, `infinite-slider.tsx`
  - Validation: Steps shows progress, Copy copies to clipboard, Slider animates
  - Notes: Use navigator.clipboard for copy, CSS for slider animation

- [ ] **P7-T05:** Migrate calendar components (1h) - **Priority: Medium**
  - Depends on: P3-T08 (calendar page)
  - Files: `client/src/components/business/calendar/` (all files from old)
  - Validation: Calendar renders with events, views switch
  - Notes: FullCalendar or custom calendar grid

### 7.3 SaaS & Skeleton Components (2 tasks, 3h)

- [ ] **P7-T06:** Migrate SaaS components (1.5h) - **Priority: Medium**
  - Depends on: None
  - Files: `client/src/components/business/saas/` (all files from old)
  - Validation: All SaaS components render
  - Notes: Feature-specific UI components

- [ ] **P7-T07:** Migrate skeleton loaders (1.5h) - **Priority: High**
  - Depends on: None
  - Files: `client/src/components/ui/skeleton.tsx` and container-specific skeletons
  - Validation: Skeletons match content structures
  - Notes: CardSkeleton, ListSkeleton, TableSkeleton

### 7.4 Feature Containers (3 tasks, 3h)

- [ ] **P7-T08:** Create dashboard stat/activity containers (1h) - **Priority: High**
  - Depends on: P3-T03
  - Files: `stats-container.tsx`, `recent-activity-container.tsx`
  - Validation: Stats show mock metrics, activity shows list
  - Notes: useDashboardStats hook

- [ ] **P7-T09:** Create quick actions container (1h) - **Priority: Medium**
  - Depends on: None
  - Files: `quick-actions-container.tsx`
  - Validation: Action buttons render, clickable
  - Notes: Common actions grid

- [ ] **P7-T10:** Create remaining feature containers (1h) - **Priority: Medium**
  - Depends on: P3-T03
  - Files: Any remaining containers from spec
  - Validation: All render without errors
  - Notes: Check old/src/containers for missing items

### 7.5 Phase 7 Validation

- [ ] **P7-VAL:** Phase 7 validation checkpoint (1h) - **Priority: Critical**
  - Depends on: P7-T01 through P7-T10
  - Validation:
    - All dropdowns open/close correctly
    - Copy button copies text (check clipboard)
    - Calendar displays mock events
    - Infinite slider animates smoothly
  - Files: All Phase 7 files

---

## Phase 8: Remaining Placeholders & Cleanup (12 tasks, 12 hours)

### 8.1 Remaining Hooks (3 tasks, 3h)

- [ ] **P8-T01:** Create utility hooks (1h) - **Priority: High**
  - Depends on: None
  - Files: `use-search-param.ts`, `use-tab-param.ts`
  - Validation: Hooks provide URL param manipulation
  - Notes: useSearchParams wrapper, typed params

- [ ] **P8-T02:** Create user/me hooks (1h) - **Priority: High**
  - Depends on: P2-T01 (auth store)
  - Files: `use-me.ts`, `use-session.ts`
  - Validation: useMe returns current user, useSession returns session state
  - Notes: Subscribe to auth store

- [ ] **P8-T03:** Create notification/subscription hooks (1h) - **Priority: Medium**
  - Depends on: None
  - Files: `use-notifications.ts`, `use-subscribe.ts`, `use-sse.ts`
  - Validation: Hooks return mock notification/subscription data
  - Notes: SSE (server-sent events) placeholder

### 8.2 Remaining Stores (2 tasks, 2h)

- [ ] **P8-T04:** Create pricing and subscription stores (1h) - **Priority: High**
  - Depends on: None
  - Files: `pricing.store.ts`, `subscription.store.ts`
  - Validation: Stores have typed initial state, setter functions
  - Notes: Pricing (tiers, features), Subscription (status, nextBilling)

- [ ] **P8-T05:** Create sidebar store (1h) - **Priority: Medium**
  - Depends on: P1-T07 (AppSidebar)
  - Files: `sidebar.store.ts`
  - Validation: Store tracks collapsed state, persist to localStorage
  - Notes: persistentAtom for collapsed

### 8.3 Remaining Services (2 tasks, 2h)

- [ ] **P8-T06:** Create team/review services (1h) - **Priority: High**
  - Depends on: None
  - Files: `members.service.ts`, `reviews.service.ts`
  - Validation: Services have typed CRUD functions
  - Notes: Members (team CRUD), Reviews (list, submit)

- [ ] **P8-T07:** Create staff/scheduling services (1h) - **Priority: Medium**
  - Depends on: None
  - Files: `staff.service.ts`, `scheduling.service.ts`
  - Validation: Services have typed functions
  - Notes: Staff (list, assign), Scheduling (slots, bookings)

### 8.4 Contexts (1 task, 1h)

- [ ] **P8-T08:** Create subscription and feature-gate contexts (1h) - **Priority: High**
  - Depends on: P8-T04
  - Files: `subscription-context.tsx`, `feature-gate-context.tsx`
  - Validation: Contexts provide typed values, providers wrap app
  - Notes: Subscription (tier, features), FeatureGate (enabled features map)

### 8.5 Public Pages (1 task, 1h)

- [ ] **P8-T09:** Create public home and 404 pages (1h) - **Priority: High**
  - Depends on: P3-T04 (home containers)
  - Files: `client/src/pages/(public)/home.tsx`, `pages/(not-found)/not-found.tsx`
  - Validation: Home renders landing page, 404 renders on invalid route
  - Notes: Home composes Hero, Features, Pricing; 404 has "Back Home" link

### 8.6 Final Cleanup (3 tasks, 3h)

- [ ] **P8-T10:** Verify and fix all import paths (1h) - **Priority: Critical**
  - Depends on: All previous tasks
  - Files: All files in client/src/
  - Validation: `tsc --noEmit` passes with zero errors
  - Notes: Run tsc, fix any import resolution errors

- [ ] **P8-T11:** Remove unused imports and format code (1h) - **Priority: High**
  - Depends on: P8-T10
  - Files: All files in client/src/
  - Validation: ESLint passes, Prettier formatted
  - Notes: `npm run lint -- --fix`, `npm run format`

- [ ] **P8-T12:** Final build and smoke test (1h) - **Priority: Critical**
  - Depends on: P8-T10, P8-T11
  - Validation:
    - `npm run build` succeeds
    - Dev server starts without errors
    - Navigate through all route groups (public, auth, protected)
    - No console errors in browser
  - Files: Entire client/src/

### 8.7 Phase 8 Validation

- [ ] **P8-VAL:** Phase 8 and migration complete validation (1h) - **Priority: Critical**
  - Depends on: P8-T01 through P8-T12
  - Validation:
    - Count hooks: 17 files in /hooks
    - Count stores: 6 files in /stores
    - Count services: 10 files in /services
    - Count contexts: 3 files in /contexts
    - Full post-migration checklist from spec
  - Files: All Phase 8 files + complete codebase

---

## Task Dependency Graph

```
Phase 1 (Foundation)
├── P1-T01 → P1-T02, P1-T03, P1-T04 (layouts)
├── P1-T05 → P1-T06, P1-T08 (logo → header, dropdown)
├── P1-T10 → P1-T09 (org context → org switcher)
└── P1-T12 (utilities, parallel)

Phase 2 (Auth) - Depends P1
├── P2-T01 → P2-T02 → P2-T03 → P2-T04 (store → service → hook → guard)
├── P2-T03 → P2-T05, P2-T06 (hook → forms)
└── P2-T05, P2-T06, P2-T07 → P2-T08, P2-T09 (forms → pages)

Phase 3 (Dashboard) - Depends P1, P2
├── P3-T01, P3-T02, P3-T03 (hooks, parallel)
├── P3-T02 → P3-T05 (conversations hook → chat container)
├── P3-T01 → P3-T06 (agents hook → dropdown containers)
├── P3-T07, P3-T08, P3-T09, P3-T10 (pages, parallel after hooks/containers)

Phase 4 (Settings) - Depends P1
├── P1-T02 → P4-T01, P4-T02 (settings layout → pages)
├── P1-T03 → P4-T03, P4-T04 (account layout → pages)
└── P4-T02 → P4-T05 (members page → invite form)

Phase 5 (Onboarding) - Depends P1, P2
├── P5-T01 → P5-T02 (store/hooks → page)
└── P5-T01 → P5-T03, P5-T04, P5-T05 (hooks → forms)

Phase 6 (Orgs) - Depends P1, P2
├── P6-T01 → P6-T02 (store/service → hook)
├── P6-T02 → P6-T03, P6-T04 (hook → pages/forms)
└── P6-T01, P1-T09 → P6-T05 (org store + switcher → integration)

Phase 7 (Features) - Depends P3
├── P3-T03 → P7-T01, P7-T08 (dashboard hooks → containers)
├── P7-T01 → P7-T02 (dropdowns cascade)
├── P7-T03, P7-T04, P7-T05, P7-T06, P7-T07 (components, mostly parallel)
└── P7-T10 (remaining containers)

Phase 8 (Cleanup) - Depends All
├── P8-T01, P8-T02, P8-T03 (hooks, parallel)
├── P8-T04, P8-T05 (stores, parallel)
├── P8-T06, P8-T07 (services, parallel)
├── P8-T08 (contexts, after stores)
├── P8-T09 (pages, after P3 containers)
└── P8-T10, P8-T11, P8-T12 (cleanup cascade)
```

---

## Priority Legend

- **Critical:** Blocks other phases, required for core functionality
- **High:** Important for phase completion, some dependencies
- **Medium:** Can be deferred, nice-to-have or polish

## Validation Patterns

**TypeScript Check:**
```bash
cd client && npm run type-check
```

**ESLint Check:**
```bash
cd client && npm run lint
```

**Dev Server Smoke Test:**
```bash
cd client && npm run dev
# Navigate through routes manually
```

**Build Test:**
```bash
cd client && npm run build
```

---

**Total Tasks:** 74  
**Estimated Effort:** 91 hours (~11-12 working days)  
**Critical Path:** 56 hours (Phases 1→2→3→7)  
**Parallel Work:** 35 hours (Phases 4, 5, 6, 8 partial)
