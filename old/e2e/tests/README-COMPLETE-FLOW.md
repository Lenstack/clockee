# Complete User Flow E2E Tests

This test suite validates the entire user journey from sign-in to sign-out.

## Test Coverage

### 1. **Full Registration to Dashboard Flow**
Tests:
- ✅ Sign in with credentials
- ✅ Create first organization
- ✅ Complete onboarding steps (business info, services, availability)
- ✅ Choose subscription plan
- ✅ Navigate to dashboard
- ✅ Sign out

### 2. **Multiple Organization Management**
Tests:
- ✅ Create first organization
- ✅ Create second organization
- ✅ Switch between organizations
- ✅ Verify correct org context after switching
- ✅ Sign out

### 3. **Subscription Plan Selection**
Tests:
- ✅ Sign in and create organization
- ✅ Navigate to billing after onboarding
- ✅ View available plans
- ✅ Select paid plan (Pro)
- ✅ Confirm upgrade
- ✅ Access dashboard with new plan

### 4. **Authentication State Persistence**
Tests:
- ✅ Sign in
- ✅ Verify auth persists across multiple pages
- ✅ Sign out
- ✅ Verify auth cleared (redirect to sign-in)

## Running the Tests

### Run All Complete Flow Tests
```bash
npm run test:e2e -- e2e/tests/complete-user-flow.spec.ts
```

### Run Specific Test Case
```bash
# Full registration flow only
npm run test:e2e -- e2e/tests/complete-user-flow.spec.ts -g "should complete full user registration to dashboard flow"

# Multiple organizations only
npm run test:e2e -- e2e/tests/complete-user-flow.spec.ts -g "should create and switch between multiple organizations"

# Subscription selection only
npm run test:e2e -- e2e/tests/complete-user-flow.spec.ts -g "should handle subscription plan selection"

# Authentication persistence only
npm run test:e2e -- e2e/tests/complete-user-flow.spec.ts -g "should maintain authentication state"
```

### Debug Mode
```bash
npm run test:e2e:debug -- e2e/tests/complete-user-flow.spec.ts
```

### Run with Specific Browser
```bash
# Chromium only
npm run test:e2e:chromium -- e2e/tests/complete-user-flow.spec.ts

# Firefox only
npm run test:e2e:firefox -- e2e/tests/complete-user-flow.spec.ts

# WebKit only
npm run test:e2e:webkit -- e2e/tests/complete-user-flow.spec.ts
```

### UI Mode (Interactive)
```bash
npm run test:e2e:ui -- e2e/tests/complete-user-flow.spec.ts
```

## Test Data

Each test run uses unique test data to prevent conflicts:
- **Email**: `test.{timestamp}@clockee.test`
- **Password**: `Test1234!`
- **Organization Names**: `Test Organization {timestamp}`, `Secondary Organization {timestamp}`

## Required Test IDs

The tests rely on the following data-testid attributes in the application:

### Authentication
- `[data-testid="user-menu"]` - User menu dropdown
- `[data-testid="sign-out"]` - Sign out button
- `[name="email"]` - Email input field
- `[name="password"]` - Password input field

### Organizations
- `[data-testid="org-list"]` - Organization list container
- `[data-testid="create-org"]` - Create organization button
- `[name="orgName"]` - Organization name input
- `[name="orgSlug"]` - Organization slug input
- `[data-testid="org-switcher"]` - Organization switcher dropdown
- `[data-testid="current-org"]` - Current organization display
- `[data-testid="org-{name}"]` - Individual org in switcher list

### Onboarding
- `[data-testid="onboarding-step-1"]` - Business info step
- `[data-testid="onboarding-step-2"]` - Services step
- `[data-testid="onboarding-step-3"]` - Availability step
- `[data-testid="onboarding-complete"]` - Complete step
- `[data-testid="onboarding-next"]` - Next step button
- `[data-testid="onboarding-skip"]` - Skip step button
- `[data-testid="complete-onboarding"]` - Complete onboarding button

### Subscription/Billing
- `[data-testid="current-plan-badge"]` - Current plan display
- `[data-testid="plan-cards"]` - Plan cards container
- `[data-testid="plan-pro"]` - Pro plan card
- `[data-testid="upgrade-button"]` - Upgrade plan button
- `[data-testid="upgrade-modal"]` - Upgrade confirmation modal
- `[data-testid="confirm-upgrade"]` - Confirm upgrade button
- `[data-testid="close-modal"]` - Close modal button

### Dashboard
- `[data-testid="dashboard-welcome"]` - Welcome message

## Troubleshooting

### Test Fails on Organization Creation
**Issue**: Organization creation times out  
**Solution**: Ensure backend API is running and `POST /organizations` endpoint is functional

### Test Fails on Auth
**Issue**: Sign in doesn't redirect properly  
**Solution**: Verify authentication endpoint and redirect logic

### Test Fails on Onboarding
**Issue**: Onboarding steps not found  
**Solution**: Ensure onboarding flow URLs match (`/onboarding`, `/onboarding/services`, `/onboarding/availability`, `/onboarding/complete`)

### Test Fails on Subscription
**Issue**: Billing page doesn't load  
**Solution**: Verify subscription context provider is properly configured

## Best Practices

1. **Unique Test Data**: Always use timestamps to generate unique test data
2. **Cleanup**: Tests should clean up after themselves (sign out, delete test orgs if possible)
3. **Wait Strategies**: Use `waitForURL` and `waitForSelector` with appropriate timeouts
4. **Test Isolation**: Each test should be independent and not rely on previous test state
5. **Descriptive Test Names**: Use clear, descriptive test names that explain what's being tested

## Contributing

When adding new tests:
1. Follow the existing test structure
2. Use descriptive step names in `test.step()`
3. Add proper waits and assertions
4. Clean up test state in `afterEach`
5. Document any new data-testid requirements
