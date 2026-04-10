# Exploration: UI Migration from /old to /client

**Change Name:** ui-migration  
**Date:** 2026-04-09  
**Exploration Type:** Architecture Analysis

---

## Executive Summary

This exploration analyzes the current state of the UI codebase to plan a migration from `/old/src` (206 TypeScript files) to `/client/src` (60 TypeScript files). The goal is to migrate **UI ONLY** with clean architecture, following Netflix reference patterns, while separating presentation from business logic.

---

## Current State

### /old/src Structure (206 files)

```
old/src/
├── pages/                     # Route-based page components
│   ├── (auth)/                # Auth pages (sign-in, sign-up, etc.)
│   ├── (protected)/
│   │   ├── (dashboard)/       # 13 dashboard pages
│   │   ├── (settings)/        # 8 settings pages
│   │   ├── (account)/         # 4 account pages
│   │   ├── (onboarding)/      # Onboarding flow
│   │   └── (organizations)/   # Organization management
│   ├── (public)/              # Public pages
│   └── (not-found)/           # 404 page
├── containers/                # Feature components (16 files)
│   ├── agents/                # Agent dropdown
│   ├── conversations/         # Chat component
│   ├── contacts/              # Contact dropdown
│   ├── scheduling/            # Schedule dropdown
│   ├── payments/              # Payment dropdown
│   ├── reviews/               # Review dropdown
│   ├── members/               # Member dropdown
│   ├── services/              # Service dropdown
│   ├── staff/                 # Staff dropdown
│   ├── org-switcher/          # Organization switcher
│   └── home/                  # Landing page sections (hero, features, pricing, etc.)
├── components/                # Mixed UI & business components
│   ├── ui/                    # Base UI components
│   ├── calendar/              # Calendar components
│   ├── saas/                  # SaaS-specific components
│   ├── skeleton/              # Loading skeletons
│   └── *.tsx                  # App-level components (header, sidebar, footer, etc.)
├── forms/                     # Form components
│   ├── (auth)/                # Auth forms (login, signup, 2FA, etc.)
│   ├── (onboarding)/          # Onboarding forms
│   ├── (settings)/            # Settings forms
│   ├── (agents)/              # Agent creation forms
│   └── (organizations)/       # Organization forms
├── layouts/                   # Layout components (4 files)
│   ├── dashboard.tsx          # Main dashboard layout with sidebar
│   ├── settings.tsx           # Settings layout
│   ├── account.tsx            # Account layout
│   └── onboarding.tsx         # Onboarding layout
├── hooks/                     # Custom hooks (17 files)
│   ├── use-auth.tsx
│   ├── use-agents.ts
│   ├── use-contacts.ts
│   ├── use-conversations.ts
│   ├── use-organizations.ts
│   ├── use-members.ts
│   ├── use-services.tsx
│   ├── use-onboarding.tsx
│   ├── use-subscribe.tsx
│   └── ... (8 more)
├── stores/                    # Zustand stores (5 organized + 1 root)
│   ├── (auth)/                # Auth state
│   ├── (organization)/        # Organization state
│   ├── (onboarding)/          # Onboarding state
│   ├── (pricing)/             # Pricing state
│   ├── (sidebar)/             # Sidebar state
│   └── subscription.store.ts
├── contexts/                  # React contexts (3 main)
│   ├── subscription-context.tsx
│   ├── feature-gate-context.tsx
│   └── current-org-context.tsx
├── guards/                    # Route guards
├── providers/                 # App providers
├── helpers/                   # Utility helpers
├── constants/                 # App constants
├── lib/                       # Library utilities
└── styles/                    # Global styles
```

### /client/src Structure (60 files)

```
client/src/
├── pages/                     # EMPTY - Only route group folders exist
│   ├── (auth)/                # Empty
│   ├── (protected)/           # Empty subfolders
│   ├── (public)/              # Empty
│   └── (not-found)/           # Empty
├── containers/                # EMPTY (0 files)
├── components/
│   └── ui/                    # ~50 shadcn-style UI components ✅
│       ├── button.tsx
│       ├── card.tsx
│       ├── dialog.tsx
│       ├── table.tsx
│       └── ... (45 more)
├── layouts/                   # EMPTY (0 files)
├── forms/                     # DOES NOT EXIST
├── hooks/                     # Minimal (1 file)
│   └── use-mobile.ts          # Only hook
├── stores/                    # EMPTY (0 files)
├── contexts/                  # EMPTY (0 files)
├── context/                   # EMPTY
├── providers/                 # Basic providers
├── routes/                    # Route definitions
├── constants/                 # Some constants
├── config/                    # Configuration
├── types/                     # TypeScript types
├── utils/                     # Utilities
├── lib/                       # Library utilities
├── helpers/                   # Helpers
└── guards/                    # Guards
```

### Netflix Reference Architecture

```
netflix/src/
├── __tests__/                 # Tests
├── components/                # UI components
├── containers/                # Feature components
├── pages/                     # Page components
├── hooks/                     # Custom hooks
├── context/                   # React contexts
├── helpers/                   # Helper functions
├── utils/                     # Utilities
├── lib/                       # Libraries
├── constants/                 # Constants
├── fixtures/                  # Test fixtures
├── app.js                     # App root
├── global-styles.js           # Global styles
└── index.js                   # Entry point
```

---

## Affected Areas

### Migration Scope

| Category | /old/src | /client/src | Migration Action |
|----------|----------|-------------|------------------|
| **Pages** | ~30 pages | 0 pages | Migrate all pages |
| **Containers** | 16 containers | 0 containers | Create all containers |
| **UI Components** | Mixed with business | ~50 shadcn components | Keep client, migrate business components |
| **Business Components** | ~20 components | 0 components | Migrate to /components or /containers |
| **Forms** | ~14 forms | 0 forms | Migrate all forms |
| **Layouts** | 4 layouts | 0 layouts | Migrate all layouts |
| **Hooks** | 17 hooks | 1 hook | Create placeholder hooks |
| **Stores** | 6 stores | 0 stores | Create placeholder stores |
| **Contexts** | 3 contexts | 0 contexts | Migrate contexts |

### File Count Summary

- **To Migrate:** ~146 files (pages, containers, forms, layouts, business components, contexts)
- **To Create (placeholders):** ~50 files (hooks, stores - UI only, no logic)
- **Already Present:** ~60 files (UI components, basic structure)

---

## Approaches

### Approach 1: Literal Migration (Copy-Paste)

**Description:** Copy all files from /old to /client with minimal changes.

**Pros:**
- Fastest approach
- Preserves existing functionality
- Low risk of breaking changes

**Cons:**
- Carries over technical debt
- Doesn't improve architecture
- Mixed concerns remain (UI + logic in same components)
- Doesn't follow clean architecture principles

**Effort:** Low (1-2 days)  
**Technical Debt:** High (carries over existing issues)

---

### Approach 2: Clean Architecture Migration (Recommended)

**Description:** Migrate UI components while separating concerns using clear layers:

```
client/src/
├── components/
│   ├── ui/                    # Atomic UI components (shadcn) - ✅ Already here
│   └── business/              # Business-specific UI components (migrated)
├── containers/                # Feature components that compose business components
├── pages/                     # Route components that compose containers
├── hooks/                     # Placeholder hooks (UI-only, no API calls)
├── services/                  # Placeholder services (future API integration)
├── layouts/                   # Layout components
├── forms/                     # Form components
├── contexts/                  # React contexts (UI state only)
└── providers/                 # App providers
```

**Pros:**
- Clean separation of concerns
- Follows Single Responsibility Principle
- Component-driven architecture
- Easy to add backend logic later
- Follows Netflix reference patterns
- Maintainable and scalable

**Cons:**
- Requires refactoring during migration
- Need to identify and separate UI from logic
- More upfront planning required

**Effort:** Medium (3-5 days)  
**Technical Debt:** Low (establishes clean patterns)

---

### Approach 3: Incremental Migration with Strangler Pattern

**Description:** Migrate feature by feature, running both /old and /client in parallel during transition.

**Pros:**
- Low risk - can rollback per feature
- Allows testing in production
- Team can adapt gradually

**Cons:**
- Most complex to coordinate
- Requires routing logic to switch between old/new
- Longer overall timeline
- Context switching for developers

**Effort:** High (2-3 weeks)  
**Technical Debt:** Medium (temporary duplication)

---

## Recommendation

**Use Approach 2: Clean Architecture Migration**

### Why:

1. **Aligns with Project Goals:** The objective explicitly states "clean architecture" and "clear separation between presentation and logic"

2. **Netflix Reference:** Follows the reference architecture provided (components/containers/pages separation)

3. **Future-Proof:** Placeholder hooks/services make it easy to integrate backend later without refactoring

4. **Maintainability:** Clean code practices and SRP make the codebase easier to maintain and extend

5. **Component-Driven:** Enables better reusability and testing of UI components

### Migration Principles:

1. **UI Components** (`/components/ui/`) - Already in place (shadcn)
2. **Business Components** (`/components/business/`) - Migrate from /old/components (non-UI components like app-header, app-sidebar, chat, etc.)
3. **Containers** (`/containers/`) - Migrate feature components from /old/containers
4. **Pages** (`/pages/`) - Migrate all pages from /old/pages
5. **Layouts** (`/layouts/`) - Migrate from /old/layouts
6. **Forms** (`/forms/`) - Migrate from /old/forms
7. **Hooks** (`/hooks/`) - Create placeholders that return mock data
8. **Services** (`/services/`) - Create new folder with placeholder API functions
9. **Contexts** (`/contexts/`) - Migrate from /old/contexts
10. **Stores** (`/stores/`) - Create placeholder Zustand stores with mock state

---

## Migration Categories

### Category 1: Pure UI (No Changes Needed)
- ✅ `/client/src/components/ui/*` - Already exists (50+ shadcn components)

### Category 2: Business UI Components (Migrate to /components/business/)
- `app-header.tsx`, `app-sidebar.tsx`, `app-footer.tsx`, `app-logo.tsx`
- `app-dropdown.tsx`, `app-notifications.tsx`, `app-credits.tsx`
- `chat.tsx`, `steps.tsx`, `custom-pagination.tsx`
- `mode-toggle.tsx`, `language-combobox.tsx`, `model-combobox.tsx`
- Calendar components, SaaS components, Skeleton components

### Category 3: Containers (Migrate to /containers/)
- `hero.tsx`, `features.tsx`, `pricing.tsx`, `solution.tsx` (home page sections)
- `agent-dropdown.tsx`, `contact-dropdown.tsx`, `member-dropdown.tsx`
- `chat.tsx`, `schedule-dropdown.tsx`, `payment-dropdown.tsx`
- `org-switcher.tsx`, `service-dropdown.tsx`, `staff-dropdown.tsx`

### Category 4: Pages (Migrate to /pages/)
- All dashboard pages (~13 files)
- All settings pages (~8 files)
- All account pages (~4 files)
- Auth pages (~5 files)
- Onboarding page
- Organization pages
- Public pages

### Category 5: Forms (Migrate to /forms/)
- Auth forms (credentials, sign-up, 2FA, magic-link, forgot/reset password)
- Onboarding forms (availability, business, services)
- Settings forms (invite-member)
- Agent forms (create_custom)
- Organization forms (create, update)

### Category 6: Layouts (Migrate to /layouts/)
- `dashboard.tsx` - Main dashboard with sidebar
- `settings.tsx` - Settings layout
- `account.tsx` - Account layout
- `onboarding.tsx` - Onboarding layout

### Category 7: Contexts (Migrate to /contexts/)
- `subscription-context.tsx`
- `feature-gate-context.tsx`
- `current-org-context.tsx`

### Category 8: Placeholder Hooks (Create new)
Create stubs that return mock data:
```typescript
// use-agents.ts
export const useAgents = () => {
  // TODO: Implement API call
  return {
    data: [],
    isLoading: false,
    error: null,
  };
};
```

### Category 9: Placeholder Stores (Create new)
Create Zustand stores with initial state:
```typescript
// auth.store.ts
export const useAuthStore = create<AuthState>(() => ({
  user: null,
  isAuthenticated: false,
  // TODO: Implement actions
}));
```

---

## Risks

1. **Logic Leakage:** Some "UI" components in /old may contain business logic that needs to be identified and separated
   - *Mitigation:* Review each component during migration for API calls, complex state management

2. **Import Path Changes:** /old uses `@/` alias, /client may have different configuration
   - *Mitigation:* Verify tsconfig.json path mappings before migration

3. **Dependency Mismatch:** /old and /client may have different package.json versions
   - *Mitigation:* Sync dependencies before starting migration

4. **Styling Conflicts:** TailwindCSS 4 in /client may have different configuration than /old
   - *Mitigation:* Compare tailwind.config.js and global CSS before migration

5. **Route Group Conflicts:** Both use route groups `(protected)`, `(auth)`, etc. - ensure consistent structure
   - *Mitigation:* Map exact route structure before migration

---

## Ready for Proposal

**YES** - This exploration provides sufficient context to create a detailed migration proposal.

### Next Steps for Orchestrator:

1. **sdd-propose:** Create migration proposal with timeline, priorities, and phased approach
2. **sdd-spec:** Define requirements and scenarios for each migration category
3. **sdd-design:** Create technical architecture document with folder structure and patterns
4. **sdd-tasks:** Break down into granular implementation tasks

### Information to Carry Forward:

- **Migration approach:** Clean Architecture (Approach 2)
- **Target structure:** Netflix-inspired (components/containers/pages)
- **Key principle:** UI only, no business logic - placeholder hooks/services
- **File count:** ~146 files to migrate, ~50 placeholder files to create
- **Already done:** UI components (50+ shadcn), basic folder structure

---

## Appendix: File Inventory

### Pages to Migrate (30 files)
```
/old/src/pages/(protected)/(dashboard)/
  - dashboard.tsx, calendar.tsx, scheduling.tsx, conversations.tsx
  - payments.tsx, services.tsx, resources.tsx, locations.tsx
  - contacts.tsx, agents.tsx, agent.tsx, reviews.tsx
  - staff.tsx, waitlist.tsx

/old/src/pages/(protected)/(settings)/
  - settings.tsx, notifications.tsx, api-keys.tsx
  - members.tsx, branding.tsx, integrations.tsx
  - webhooks.tsx, billing.tsx

/old/src/pages/(protected)/(account)/
  - account.tsx, profile.tsx, notifications.tsx, security.tsx

/old/src/pages/(protected)/(onboarding)/
  - onboarding.tsx

/old/src/pages/(protected)/(organizations)/
  - organizations.tsx

/old/src/pages/(auth)/
  - sign-in.tsx, sign-up.tsx, ...

/old/src/pages/(public)/
  - home.tsx, ...

/old/src/pages/(not-found)/
  - not-found.tsx
```

### Containers to Migrate (16 files)
```
/old/src/containers/
  - home/: hero.tsx, features.tsx, pricing.tsx, solution.tsx, usecases.tsx, logo-cloud.tsx, header.tsx
  - agents/: agent-dropdown.tsx
  - contacts/: contact-dropdown.tsx
  - conversations/: chat.tsx
  - members/: member-dropdown.tsx
  - org-switcher/: org-switcher.tsx
  - payments/: payment-dropdown.tsx
  - reviews/: review-dropdown.tsx
  - scheduling/: schedule-dropdown.tsx
  - services/: service-dropdown.tsx
  - staff/: staff-dropdown.tsx
```

### Forms to Migrate (14 files)
```
/old/src/forms/(auth)/
  - credentials.tsx, sign-up.tsx, two-factor-verify.tsx
  - social.tsx, magic-link.tsx, forgot-password.tsx, reset-password.tsx

/old/src/forms/(onboarding)/
  - availability.tsx, business.tsx, services.tsx

/old/src/forms/(settings)/
  - invite-member.tsx

/old/src/forms/(agents)/
  - create_custom.tsx

/old/src/forms/(organizations)/
  - create.tsx, update.tsx
```

### Business Components to Migrate (~20 files)
```
/old/src/components/
  - app-header.tsx, app-sidebar.tsx, app-footer.tsx
  - app-logo.tsx, app-dropdown.tsx, app-notifications.tsx
  - app-credits.tsx, app-banner.tsx, app-pricing.tsx
  - chat.tsx, steps.tsx, custom-pagination.tsx
  - custom-sheet.tsx, progressive-blur.tsx
  - mode-toggle.tsx, language-combobox.tsx, model-combobox.tsx
  - copy-button.tsx, confim-dialog.tsx, theme-provider.tsx
  - infinite-slider.tsx
```

### Layouts to Migrate (4 files)
```
/old/src/layouts/
  - dashboard.tsx, settings.tsx, account.tsx, onboarding.tsx
```

### Contexts to Migrate (3 files)
```
/old/src/contexts/
  - subscription-context.tsx, feature-gate-context.tsx, current-org-context.tsx
```

### Hooks to Create (17 placeholder files)
```
/client/src/hooks/
  - use-auth.ts, use-agents.ts, use-contacts.ts, use-conversations.ts
  - use-members.ts, use-organizations.ts, use-services.ts
  - use-onboarding.ts, use-subscribe.ts, use-notifications.ts
  - use-sse.ts, use-me.ts, use-session.ts
  - use-search-param.ts, use-tab-param.ts, use-onboarding-step.ts
  - use-mobile.ts (already exists)
```

### Stores to Create (6 placeholder files)
```
/client/src/stores/
  - auth.store.ts, organization.store.ts, onboarding.store.ts
  - pricing.store.ts, sidebar.store.ts, subscription.store.ts
```

### Services to Create (~10 placeholder files)
```
/client/src/services/
  - auth.service.ts, agents.service.ts, contacts.service.ts
  - conversations.service.ts, members.service.ts, organizations.service.ts
  - services.service.ts, scheduling.service.ts, payments.service.ts
  - reviews.service.ts
```

---

**Exploration Complete** ✅
