# Specifications: UI Migration from /old to /client

**Change Name:** ui-migration  
**Date:** 2026-04-10  
**Status:** Ready for Implementation  
**Topic Key:** sdd/ui-migration/spec

---

## Executive Summary

This specification document defines detailed requirements, acceptance criteria, and success scenarios for the 8-phase UI migration from `/old/src` (206 files) to `/client/src` (60 files). The migration follows **Clean Architecture principles** with UI-only components, placeholder hooks/services for future backend integration, and strict separation of concerns.

### Key Metrics

| Metric | Target |
|--------|--------|
| Total Phases | 8 |
| Files to Migrate | ~146 files |
| Placeholder Files to Create | ~60 files |
| Critical Path Duration | 20-24 hours |
| Total Estimated Effort | 32-45 hours |

### Migration Principles

1. **UI Only:** No business logic in components - all API calls stubbed with TODO comments
2. **Clean Architecture:** components → containers → pages hierarchy
3. **Single Responsibility:** Each component has one clear purpose
4. **Type Safety:** TypeScript strict mode compliant
5. **Modern Stack:** React 19 + TailwindCSS 4 compatible
6. **Placeholder Pattern:** Hooks/services return mock data with typed interfaces

---

## Phase 1: Foundation

### Phase Goal

Establish the structural foundation that all other phases depend on: layouts, core business components, providers, and base contexts.

### Files to Migrate

#### Layouts (4 files)
- `/old/src/layouts/dashboard.tsx` → `/client/src/layouts/dashboard.tsx`
- `/old/src/layouts/settings.tsx` → `/client/src/layouts/settings.tsx`
- `/old/src/layouts/account.tsx` → `/client/src/layouts/account.tsx`
- `/old/src/layouts/onboarding.tsx` → `/client/src/layouts/onboarding.tsx`

#### Core Business Components (~12 files)
- App shell: `app-header.tsx`, `app-sidebar.tsx`, `app-footer.tsx`, `app-logo.tsx`
- Navigation: `app-dropdown.tsx`, `org-switcher.tsx`
- Utilities: `mode-toggle.tsx`, `language-combobox.tsx`, `theme-provider.tsx`
- Common: `custom-pagination.tsx`, `confirm-dialog.tsx`, `custom-sheet.tsx`

#### Contexts (1 file)
- `current-org-context.tsx` (needed for org-switcher)

### Functional Requirements

1. **Layout System**
   - Dashboard layout renders with collapsible sidebar navigation
   - Settings layout renders with tab-based navigation
   - Account layout renders with profile navigation
   - Onboarding layout renders with step indicator
   - All layouts support responsive breakpoints (mobile, tablet, desktop)

2. **Navigation Components**
   - App header displays logo, navigation links, and user actions
   - App sidebar displays navigation menu with route groups
   - Org switcher displays organization selector with mock data

3. **Utility Components**
   - Mode toggle switches between light/dark themes
   - Theme provider wraps app with theme context
   - Custom pagination displays pagination controls
   - Confirm dialog displays confirmation prompts
   - Custom sheet displays slide-out panels

4. **Context**
   - Current org context provides organization state to consumers
   - Mock organization data available for testing

### Non-Functional Requirements

1. **Performance**
   - Layouts render within 100ms on initial load
   - Theme toggle responds within 50ms
   - No layout shift after initial render (CLS < 0.1)

2. **Accessibility**
   - All interactive elements have proper ARIA labels
   - Keyboard navigation works for all dropdowns and menus
   - Color contrast meets WCAG AA standards

3. **Code Quality**
   - Components follow Single Responsibility Principle
   - Props defined with TypeScript interfaces
   - No `any` types in component signatures
   - ESLint passes with zero errors

### Placeholders Needed

#### Context (1)
```typescript
// current-org-context.tsx
// TODO: Implement organization fetching logic
// Mock: Returns static organization object
interface CurrentOrgContextType {
  currentOrg: Organization | null;
  organizations: Organization[];
  switchOrg: (orgId: string) => void;
}
```

### Acceptance Criteria

- [ ] All 4 layouts render without TypeScript errors
- [ ] Dashboard layout renders with sidebar (collapsed and expanded states)
- [ ] Settings layout renders with functional tab navigation
- [ ] Account layout renders with profile sections
- [ ] Onboarding layout renders with step progress indicator
- [ ] App header displays logo and navigation items
- [ ] App sidebar shows navigation menu for all route groups
- [ ] Org switcher opens dropdown with mock organizations (3+ items)
- [ ] Theme toggle switches between light/dark modes
- [ ] Theme preference persists across page reloads (localStorage)
- [ ] Language combobox renders with 3+ language options
- [ ] Custom pagination renders with prev/next buttons
- [ ] Confirm dialog opens and closes with proper animations
- [ ] Custom sheet slides in/out on trigger
- [ ] Current org context provider wraps app without errors
- [ ] All components pass `tsc --noEmit` compilation
- [ ] All components pass ESLint with zero errors
- [ ] No console warnings or errors in browser

### Success Scenarios

#### Scenario 1: User Navigates Dashboard
**Given** the foundation phase is complete  
**When** user lands on any dashboard page  
**Then** the dashboard layout renders with sidebar navigation visible

#### Scenario 2: User Switches Theme
**Given** the theme provider is configured  
**When** user clicks the theme toggle button  
**Then** the theme switches between light and dark modes  
**And** the preference is saved to localStorage

#### Scenario 3: User Switches Organization
**Given** the org switcher is rendered  
**When** user clicks the org switcher  
**Then** a dropdown opens with mock organizations  
**And** selecting an organization updates the context

#### Scenario 4: Responsive Layout
**Given** the dashboard layout is rendered  
**When** user resizes browser to mobile width (< 768px)  
**Then** the sidebar collapses to icon-only mode  
**And** navigation is accessible via hamburger menu

---

## Phase 2: Authentication Flow

### Phase Goal

Enable user authentication - the entry point for all protected routes. Complete authentication UI flow with all forms and mock auth state.

### Files to Migrate

#### Auth Pages (5 files)
- `sign-in.tsx`, `sign-up.tsx`, `verify-email.tsx`, `reset-password.tsx`, `2fa-verify.tsx`

#### Auth Forms (7 files)
- `credentials.tsx`, `sign-up.tsx`, `two-factor-verify.tsx`
- `social.tsx`, `magic-link.tsx`, `forgot-password.tsx`, `reset-password.tsx`

#### Placeholders to Create
- `/client/src/hooks/use-auth.ts`
- `/client/src/stores/auth.store.ts`
- `/client/src/services/auth.service.ts`
- `/client/src/guards/auth-guard.tsx`

### Functional Requirements

1. **Auth Pages**
   - Sign-in page renders with credentials form and social login options
   - Sign-up page renders with registration form and terms acceptance
   - Verify email page renders with email verification instructions
   - Reset password page renders with password reset form
   - 2FA verify page renders with code input field

2. **Auth Forms**
   - Credentials form: email/password inputs with validation UI
   - Sign-up form: name/email/password/confirm with validation UI
   - Two-factor form: 6-digit code input with auto-focus
   - Social form: Google/Apple/Microsoft login buttons
   - Magic link form: email input with send link button
   - Forgot password form: email input with send reset link
   - Reset password form: new password/confirm with validation

3. **Auth State**
   - Mock auth state tracks authentication status
   - Auth context provides user object and auth methods
   - Auth guard protects routes (passes through in mock mode)

4. **Form Validation**
   - All forms display validation errors for invalid input
   - Required fields show error messages when empty
   - Email format validation
   - Password strength indicators (UI-only)
   - Form submission shows loading state

### Non-Functional Requirements

1. **Security (UI-only)**
   - Password inputs use `type="password"`
   - Form inputs have `autocomplete` attributes
   - No sensitive data in console logs

2. **Accessibility**
   - All form inputs have associated labels
   - Error messages linked via `aria-describedby`
   - Keyboard navigation works through all form fields

3. **Code Quality**
   - Form props defined with TypeScript interfaces
   - No direct API calls in components (use placeholder hooks)
   - All business logic stubbed with TODO comments

### Placeholders Needed

#### Hook, Store, Service, Guard
```typescript
// use-auth.ts - TODO: Implement authentication logic
interface UseAuthReturn {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
}

// auth.store.ts - TODO: Implement auth actions
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

// auth.service.ts - TODO: Implement API calls
interface AuthService {
  signIn: (credentials: Credentials) => Promise<AuthResponse>;
  signUp: (data: SignUpData) => Promise<AuthResponse>;
}

// auth-guard.tsx - TODO: Implement real auth check (Mock: Always allows)
```

### Acceptance Criteria

- [ ] Sign-in page renders with all form fields visible
- [ ] Sign-up page renders with all registration fields
- [ ] Verify email page renders with verification instructions
- [ ] Reset password page renders with password reset form
- [ ] 2FA verify page renders with 6-digit code input
- [ ] Credentials form validates email format
- [ ] Sign-up form validates password match
- [ ] All forms show error messages for invalid input
- [ ] All forms show loading state during submission
- [ ] Social login buttons render (Google, Apple, Microsoft)
- [ ] use-auth hook returns typed mock auth state
- [ ] auth.store.ts creates Zustand store with initial state
- [ ] auth.service.ts exports typed service functions
- [ ] Auth guard wraps protected routes without errors
- [ ] Mock auth state allows navigation to protected routes
- [ ] TypeScript compiles without errors
- [ ] ESLint passes with zero errors

### Success Scenarios

#### Scenario 1: User Signs In
**Given** the sign-in page is rendered  
**When** user enters valid email and password  
**And** clicks the sign-in button  
**Then** the form shows loading state  
**And** (with mock auth) navigates to dashboard

#### Scenario 2: User Signs Up
**Given** the sign-up page is rendered  
**When** user enters valid registration data  
**And** accepts terms of service  
**Then** the form shows loading state  
**And** (with mock auth) proceeds to email verification

#### Scenario 3: Protected Route Access
**Given** user is authenticated (mock)  
**When** user navigates to protected dashboard route  
**Then** auth guard allows passage  
**And** dashboard page renders

---

## Phase 3: Dashboard Core

### Phase Goal

Migrate the main dashboard experience - the primary user interface after authentication. All 13 dashboard pages render with correct layout and mock data.

### Files to Migrate

#### Dashboard Pages (13 files)
- `dashboard.tsx`, `calendar.tsx`, `scheduling.tsx`, `conversations.tsx`
- `payments.tsx`, `services.tsx`, `resources.tsx`, `locations.tsx`
- `contacts.tsx`, `agents.tsx`, `agent.tsx`, `reviews.tsx`
- `staff.tsx`, `waitlist.tsx`

#### Dashboard Containers (~8 files)
- Home: `hero.tsx`, `features.tsx`, `pricing.tsx`, `solution.tsx`
- Conversations: `chat.tsx`
- Agents/Contacts: `agent-dropdown.tsx`, `contact-dropdown.tsx`

#### Placeholders to Create
- Hooks: `use-agents.ts`, `use-contacts.ts`, `use-conversations.ts`, `use-services.ts`, `use-scheduling.ts`, `use-payments.ts`
- Services: Corresponding service files for each hook

### Functional Requirements

1. **Dashboard Pages**
   - All 13 pages render with correct layout
   - Dashboard (overview) renders with stats cards and activity feed
   - Calendar page renders with calendar view and events
   - Conversations page renders with chat/message list
   - All other pages render with appropriate list/table views

2. **Dashboard Containers**
   - Hero container renders landing page hero section
   - Features container renders features grid
   - Pricing container renders pricing cards
   - Chat container renders message list and input
   - Agent/Contact dropdowns render selectors

3. **Data Display**
   - All pages display mock data in tables/lists
   - Loading states show skeleton loaders
   - Empty states display when no data

### Non-Functional Requirements

1. **Performance**
   - Dashboard pages render within 300ms
   - Mock data loads instantly (no network delay in mock mode)

2. **Accessibility**
   - Data tables have proper headers and captions
   - Lists have proper semantic markup

3. **Code Quality**
   - All hooks return typed mock data
   - Services have typed function signatures

### Placeholders Needed

#### Hooks (6) & Services (6)
```typescript
// use-agents.ts - TODO: Implement API call
interface UseAgentsReturn {
  data: Agent[];
  isLoading: boolean;
  error: Error | null;
}

// agents.service.ts - TODO: Implement API calls
interface AgentsService {
  getAgents: (params?: QueryParams) => Promise<Agent[]>;
  getAgent: (id: string) => Promise<Agent>;
}
```

### Acceptance Criteria

- [ ] All 13 dashboard pages load without TypeScript errors
- [ ] Dashboard (overview) renders with stats cards
- [ ] Calendar page renders with calendar view
- [ ] Conversations page renders with chat container
- [ ] All other pages render with appropriate content
- [ ] Dashboard layout renders with active sidebar navigation
- [ ] All dropdown containers render correctly
- [ ] All placeholder hooks return typed mock data
- [ ] All placeholder services have typed function signatures
- [ ] Mock data displays correctly in tables/lists
- [ ] Navigation between dashboard pages works
- [ ] TypeScript compiles without errors
- [ ] ESLint passes with zero errors

### Success Scenarios

#### Scenario 1: User Views Dashboard Overview
**Given** user is authenticated and on dashboard  
**When** dashboard page loads  
**Then** stats cards display mock data  
**And** activity feed shows recent items

#### Scenario 2: User Views Conversations
**Given** user navigates to conversations page  
**When** conversations page loads  
**Then** chat container renders  
**And** message list displays mock conversations

#### Scenario 3: User Navigates Between Pages
**Given** user is on dashboard page  
**When** user clicks sidebar navigation  
**Then** page changes without errors  
**And** active route highlighted in sidebar

---

## Phase 4: Settings & Account

### Phase Goal

Complete settings and account management UI - secondary but essential user flows. All settings and account pages render with correct layout and forms.

### Files to Migrate

#### Settings Pages (8 files)
- `settings.tsx`, `notifications.tsx`, `api-keys.tsx`
- `members.tsx`, `branding.tsx`, `integrations.tsx`
- `webhooks.tsx`, `billing.tsx`

#### Account Pages (4 files)
- `account.tsx`, `profile.tsx`, `notifications.tsx`, `security.tsx`

#### Forms (1 file)
- `invite-member.tsx` (from forms/(settings))

### Functional Requirements

1. **Settings Pages**
   - All 8 settings pages render with correct layout
   - Settings layout renders with tab navigation
   - Tab switching works without page reload

2. **Account Pages**
   - All 4 account pages render with correct layout
   - Account layout renders with profile navigation

3. **Settings Forms**
   - Invite member form renders with email input and role selector
   - Form validation displays errors for invalid input

### Non-Functional Requirements

1. **Performance**
   - Settings pages render within 200ms
   - Tab switching is instant

2. **Code Quality**
   - Props defined with TypeScript interfaces
   - No direct API calls in components

### Acceptance Criteria

- [ ] All 8 settings pages load without TypeScript errors
- [ ] All 4 account pages load without TypeScript errors
- [ ] Settings layout renders with tab navigation
- [ ] Account layout renders with profile navigation
- [ ] Tab switching works without errors
- [ ] Invite member form renders with all fields
- [ ] Invite member form validates email format
- [ ] TypeScript compiles without errors
- [ ] ESLint passes with zero errors

### Success Scenarios

#### Scenario 1: User Views Settings
**Given** user navigates to settings  
**When** settings page loads  
**Then** settings layout renders with tabs  
**And** main settings page displays categories

#### Scenario 2: User Invites Member
**Given** user is on members settings page  
**When** user clicks invite member  
**Then** invite form modal/dialog opens  
**And** form displays with email and role fields

#### Scenario 3: User Views Profile
**Given** user navigates to account profile  
**When** profile page loads  
**Then** profile form renders with user data  
**And** form fields are editable

---

## Phase 5: Onboarding Flow

### Phase Goal

Complete the onboarding user journey for new users. Multi-step onboarding flow with step progression and all forms.

### Files to Migrate

#### Onboarding Page (1 file)
- `onboarding.tsx`

#### Onboarding Forms (3 files)
- `availability.tsx`, `business.tsx`, `services.tsx`

#### Placeholders to Create
- `use-onboarding.ts`, `use-onboarding-step.ts`
- `onboarding.store.ts`

### Functional Requirements

1. **Onboarding Page**
   - Onboarding page renders with step indicator
   - Step indicator shows current step and progress
   - Navigation between steps works (next/previous)
   - Final step shows completion message

2. **Onboarding Forms**
   - Availability form renders with schedule inputs
   - Business form renders with business info inputs
   - Services form renders with services selection
   - All forms have validation UI
   - Form navigation works (next/previous buttons)

3. **Onboarding State**
   - Onboarding store tracks current step
   - Mock onboarding state tracks progress
   - Step data persists across navigation

### Non-Functional Requirements

1. **Performance**
   - Onboarding page renders within 200ms
   - Step transitions are instant (< 100ms)

2. **Accessibility**
   - Step indicator has proper ARIA labels
   - Keyboard navigation works between steps

### Placeholders Needed

#### Hooks (2) & Store (1)
```typescript
// use-onboarding.ts - TODO: Implement onboarding logic
interface UseOnboardingReturn {
  currentStep: number;
  totalSteps: number;
  isComplete: boolean;
  data: OnboardingData;
}

// use-onboarding-step.ts - TODO: Implement step management
interface UseOnboardingStepReturn {
  goToStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  completeStep: (data: StepData) => void;
}

// onboarding.store.ts - TODO: Implement onboarding actions
interface OnboardingState {
  currentStep: number;
  isComplete: boolean;
  data: OnboardingData;
}
```

### Acceptance Criteria

- [ ] Onboarding page renders without TypeScript errors
- [ ] Onboarding page displays step indicator
- [ ] Step indicator shows current step highlighted
- [ ] All 3 onboarding forms render with validation UI
- [ ] Next button navigates to next step
- [ ] Previous button navigates to previous step
- [ ] Step data persists when navigating back
- [ ] Final step shows completion message
- [ ] All placeholder hooks/stores have typed interfaces
- [ ] TypeScript compiles without errors
- [ ] ESLint passes with zero errors

### Success Scenarios

#### Scenario 1: User Starts Onboarding
**Given** user is a new user  
**When** user lands on onboarding page  
**Then** step 1 (availability) displays  
**And** step indicator shows "Step 1 of 3"

#### Scenario 2: User Completes Step
**Given** user is on step 1  
**When** user fills out availability form  
**And** clicks Next  
**Then** step 2 (business) displays  
**And** step indicator updates to "Step 2 of 3"

#### Scenario 3: User Navigates Back
**Given** user is on step 2  
**When** user clicks Previous  
**Then** step 1 displays again  
**And** previously entered data is preserved

---

## Phase 6: Organizations

### Phase Goal

Organization management UI - multi-tenant features. Organization list, create/update forms, and organization switcher.

### Files to Migrate

#### Organization Pages (1 file)
- `organizations.tsx`

#### Organization Forms (2 files)
- `create.tsx`, `update.tsx`

#### Placeholders to Create
- `use-organizations.ts`
- `organization.store.ts`
- `organizations.service.ts`

### Functional Requirements

1. **Organization Pages**
   - Organizations page renders with list of organizations
   - List displays organization cards/table with name, members, etc.
   - Create organization button visible

2. **Organization Forms**
   - Create form renders with organization name, description, etc.
   - Update form renders with editable organization data
   - Form validation displays errors for invalid input

3. **Organization State**
   - Organizations hook provides list of mock organizations
   - Organization store tracks current organization state
   - Organization service provides mock CRUD operations

### Non-Functional Requirements

1. **Performance**
   - Organizations page renders within 200ms
   - Organization switch is instant

2. **Code Quality**
   - Hook returns typed mock data
   - Store has typed initial state
   - Service has typed function signatures

### Placeholders Needed

#### Hook, Store, Service
```typescript
// use-organizations.ts - TODO: Implement API call
interface UseOrganizationsReturn {
  data: Organization[];
  isLoading: boolean;
  error: Error | null;
}

// organization.store.ts - TODO: Implement organization actions
interface OrganizationState {
  currentOrg: Organization | null;
  organizations: Organization[];
  isLoading: boolean;
}

// organizations.service.ts - TODO: Implement API calls
interface OrganizationsService {
  getOrganizations: () => Promise<Organization[]>;
  createOrganization: (data: CreateOrgData) => Promise<Organization>;
  updateOrganization: (id: string, data: UpdateOrgData) => Promise<Organization>;
}
```

### Acceptance Criteria

- [ ] Organizations page renders without TypeScript errors
- [ ] Organizations page displays list of mock organizations (3+ items)
- [ ] Create org form renders with all required fields
- [ ] Update org form renders with editable fields
- [ ] use-organizations hook returns typed mock data
- [ ] organization.store.ts creates Zustand store with initial state
- [ ] organizations.service.ts exports typed service functions
- [ ] TypeScript compiles without errors
- [ ] ESLint passes with zero errors

### Success Scenarios

#### Scenario 1: User Views Organizations
**Given** user navigates to organizations page  
**When** organizations page loads  
**Then** list of mock organizations displays  
**And** create button is visible

#### Scenario 2: User Creates Organization
**Given** user clicks create organization  
**When** create form modal/dialog opens  
**Then** form displays with name and description fields

#### Scenario 3: User Switches Organization
**Given** user has multiple organizations  
**When** user clicks org switcher  
**Then** dropdown shows all organizations  
**And** selecting one updates the current org context

---

## Phase 7: Business Features

### Phase Goal

Complete remaining business-specific feature components. All dropdown containers, business components, calendar/SaaS components, and loading states.

### Files to Migrate

#### Remaining Containers (5 files)
- `schedule-dropdown.tsx`, `payment-dropdown.tsx`, `review-dropdown.tsx`
- `service-dropdown.tsx`, `staff-dropdown.tsx`

#### Business Components (~8 files)
- `app-notifications.tsx`, `app-credits.tsx`, `app-banner.tsx`, `app-pricing.tsx`
- `steps.tsx`, `progressive-blur.tsx`, `copy-button.tsx`, `infinite-slider.tsx`

#### Calendar, SaaS, Skeleton Components
- All components from `/old/src/components/calendar/`
- All components from `/old/src/components/saas/`
- All components from `/old/src/components/skeleton/`

### Functional Requirements

1. **Dropdown Containers**
   - All dropdowns render with mock data
   - All dropdowns open/close correctly

2. **Business Components**
   - All business components render without errors
   - Copy button has clipboard functionality

3. **Calendar Components**
   - All calendar components render with mock events
   - Calendar views (month, week, day) work

4. **SaaS Components**
   - All SaaS-specific components render

5. **Skeleton Components**
   - All skeleton loaders display correctly
   - Skeletons match content structure they represent

### Non-Functional Requirements

1. **Performance**
   - Dropdowns open/close within 100ms
   - Sliders animate smoothly (60fps)

2. **Accessibility**
   - Dropdowns have proper ARIA roles
   - Sliders are keyboard navigable

### Acceptance Criteria

- [ ] All 5 dropdown containers render correctly
- [ ] All 8 business components render without errors
- [ ] All calendar components migrate without errors
- [ ] Calendar displays mock events correctly
- [ ] All SaaS components migrate without errors
- [ ] All skeleton components migrate without errors
- [ ] Skeleton loaders display correctly for lists/cards
- [ ] Copy button renders with clipboard functionality
- [ ] TypeScript compiles without errors
- [ ] ESLint passes with zero errors

### Success Scenarios

#### Scenario 1: User Opens Schedule Dropdown
**Given** user is on scheduling page  
**When** user clicks schedule dropdown  
**Then** dropdown opens with scheduling options

#### Scenario 2: User Views Calendar
**Given** user is on calendar page  
**When** calendar component loads  
**Then** calendar displays with mock events

#### Scenario 3: User Sees Loading State
**Given** user navigates to a page with async data  
**When** data is "loading" (mock)  
**Then** skeleton loaders display

---

## Phase 8: Remaining Placeholders & Cleanup

### Phase Goal

Complete all remaining placeholder files and perform final cleanup. All hooks, stores, services, contexts, and public pages created and verified.

### Files to Create/Migrate

#### Remaining Hooks (7 files)
- `use-subscribe.ts`, `use-notifications.ts`, `use-sse.ts`
- `use-me.ts`, `use-session.ts`
- `use-search-param.ts`, `use-tab-param.ts`

#### Remaining Stores (3 files)
- `pricing.store.ts`, `sidebar.store.ts`, `subscription.store.ts`

#### Remaining Services (~4 files)
- `members.service.ts`, `reviews.service.ts`, `staff.service.ts`, `scheduling.service.ts`

#### Contexts (2 files)
- `subscription-context.tsx`, `feature-gate-context.tsx`

#### Public/Not-Found Pages (2 files)
- `home.tsx` (public landing page)
- `not-found.tsx` (404 page)

### Functional Requirements

1. **Remaining Hooks**
   - All hooks return typed mock data
   - Utility hooks (search-param, tab-param) provide URL utilities

2. **Remaining Stores**
   - All stores have typed initial state

3. **Remaining Services**
   - All services have typed function signatures

4. **Contexts**
   - Both contexts have typed providers

5. **Public Pages**
   - Home page renders as public landing page
   - Not-found page renders as 404 error page

6. **Final Cleanup**
   - All import paths verified and corrected
   - No unused imports or variables
   - Code formatted with Prettier

### Non-Functional Requirements

1. **Code Quality**
   - TypeScript strict mode compliant
   - No `any` types
   - All exports properly typed

2. **Completeness**
   - All 17 hooks exist (16 placeholders + use-mobile.ts)
   - All 6 stores exist with initial state
   - All 10 services exist with stub functions
   - All 3 contexts exist

3. **Build Health**
   - TypeScript compiles without errors
   - ESLint passes with zero errors
   - Build succeeds without warnings

### Acceptance Criteria

- [ ] All 7 remaining hooks created with typed returns
- [ ] All 3 remaining stores created with initial state
- [ ] All 4 remaining services created with typed functions
- [ ] Both contexts migrated and provide context
- [ ] Home page (public) renders without errors
- [ ] Not-found page (404) renders without errors
- [ ] All 17 hooks exist in /client/src/hooks/
- [ ] All 6 stores exist in /client/src/stores/
- [ ] All 10 services exist in /client/src/services/
- [ ] All 3 contexts exist in /client/src/contexts/
- [ ] No import errors in entire codebase
- [ ] No unused imports (ESLint rule passes)
- [ ] TypeScript compiles without errors
- [ ] ESLint passes with zero errors
- [ ] Build succeeds without warnings
- [ ] No console errors in browser on any page

### Success Scenarios

#### Scenario 1: All Hooks Available
**Given** the migration is complete  
**When** checking /client/src/hooks/ directory  
**Then** all 17 hook files exist  
**And** all hooks have typed exports

#### Scenario 2: All Stores Available
**Given** the migration is complete  
**When** checking /client/src/stores/ directory  
**Then** all 6 store files exist  
**And** all stores have typed initial state

#### Scenario 3: All Services Available
**Given** the migration is complete  
**When** checking /client/src/services/ directory  
**Then** all 10 service files exist  
**And** all services have typed function signatures

#### Scenario 4: Public Pages Work
**Given** the migration is complete  
**When** user visits public home page  
**Then** home page renders without auth required  
**And** when user visits invalid route  
**Then** 404 page renders

#### Scenario 5: Full Build Success
**Given** all phases are complete  
**When** running `npm run build`  
**Then** build succeeds without errors  
**And** no TypeScript or ESLint warnings

---

## Non-Functional Requirements (Overall)

### Performance

| Metric | Target | Measurement |
|--------|--------|-------------|
| Initial Page Load | < 500ms | Lighthouse |
| First Contentful Paint | < 300ms | Chrome DevTools |
| Time to Interactive | < 1000ms | Lighthouse |
| Cumulative Layout Shift | < 0.1 | Lighthouse |
| Component Re-render | < 50ms | React DevTools |

### Accessibility

- **WCAG Level:** AA compliance
- **Keyboard Navigation:** All interactive elements accessible
- **Screen Readers:** Proper ARIA labels and roles
- **Color Contrast:** Minimum 4.5:1 for normal text
- **Focus Indicators:** Visible on all interactive elements

### Code Quality

- **TypeScript:** Strict mode enabled, no `any` types
- **ESLint:** Zero errors, warnings addressed
- **Prettier:** Consistent formatting across codebase
- **Single Responsibility:** Each component has one clear purpose
- **DRY:** No unnecessary code duplication

### Compatibility

- **React:** Version 19 compatible
- **TailwindCSS:** Version 4 compatible
- **Browsers:** Modern browsers (Chrome, Firefox, Safari, Edge latest 2 versions)
- **Mobile:** Responsive design (320px - 1920px)

---

## Technical Constraints and Boundaries

### What This Migration IS

1. **UI Components Only:** Migrating presentation layer from /old to /client
2. **Clean Architecture:** Following components → containers → pages hierarchy
3. **Placeholder Pattern:** Creating stubs for hooks/services/stores for future backend
4. **Type-Safe:** All components, hooks, and stores have TypeScript types
5. **Modern Stack:** React 19 + TailwindCSS 4 compatible

### What This Migration IS NOT

1. **NOT Backend Integration:** No API calls or real data fetching
2. **NOT Business Logic:** No complex state management or business rules
3. **NOT Testing:** Unit/integration tests not included in this migration
4. **NOT Performance Optimization:** No code splitting or lazy loading (future phase)
5. **NOT Design Changes:** Preserving existing UI/UX from /old

### Boundaries

1. **Import Paths:** All imports must use `/client/src/` aliases
2. **No Direct API Calls:** Components must use placeholder hooks/services
3. **No Logic Leakage:** Business logic must be in placeholders, not components
4. **TypeScript Strict:** No `any` types allowed in migrated code
5. **TailwindCSS 4:** All styles must be compatible with TailwindCSS 4

---

## Risk Mitigation

### Risk 1: Logic Leakage in UI Components

**Detection:** Run grep for API patterns before each phase
```bash
grep -r "fetch\|axios\|api\." client/src --include="*.tsx" --include="*.ts"
```

**Mitigation:** Extract any detected logic to placeholder services during migration

### Risk 2: Import Path Breakage

**Prevention:** Verify tsconfig.json path mappings before migration
```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./client/src/*"]
    }
  }
}
```

**Mitigation:** Run `tsc --noEmit` after each phase

### Risk 3: Styling Conflicts

**Prevention:** Compare tailwind.config.js between /old and /client
**Mitigation:** Test each migrated component visually

### Risk 4: TypeScript Errors

**Prevention:** Define proper interfaces for all props and hooks
**Mitigation:** Fix errors immediately, don't use `any` as workaround

---

## Overall Success Criteria

### Functional Criteria (All Phases)

- [ ] All 30 pages render without errors
- [ ] All 16 containers render and compose correctly
- [ ] All 14 forms render with validation UI
- [ ] All 4 layouts render with correct structure
- [ ] All 20+ business components render
- [ ] All 3 contexts provide expected values
- [ ] Navigation works across all route groups
- [ ] No console errors in browser

### Code Quality Criteria (All Phases)

- [ ] TypeScript compiles with zero errors
- [ ] ESLint passes with zero errors
- [ ] No import path errors
- [ ] Component structure follows Netflix pattern
- [ ] Placeholder hooks return typed mock data
- [ ] Placeholder stores have proper Zustand types
- [ ] Placeholder services have typed function signatures

### Architecture Criteria (All Phases)

- [ ] Clear separation: components → containers → pages
- [ ] No business logic in migrated UI components
- [ ] All API calls extracted to placeholder services
- [ ] All state management in placeholder hooks/stores
- [ ] Reusable components in `/components/business/`
- [ ] Feature components in `/containers/`
- [ ] Route components in `/pages/`

---

## Post-Migration Validation Checklist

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
- [ ] All forms validate correctly
- [ ] No console errors in browser dev tools

---

**Specifications Complete** ✅

**Ready for:** Design Phase (sdd-design)
