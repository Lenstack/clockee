# E2E Testing Guide

## Setup

### Prerequisites

```bash
# Install dependencies
bun install

# Install Playwright browsers
bunx playwright install

# Install system dependencies (Linux only)
sudo npx playwright install-deps
```

## Running Tests

### All Tests

```bash
# Run all tests on all browsers
bunx playwright test

# Or use the helper script
./test-e2e.sh
```

### Specific Tests

```bash
# Run multi-tenant tests
bunx playwright test -g "multi-tenant"

# Run subscription tests
bunx playwright test -g "subscription"

# Run RBAC tests
bunx playwright test -g "RBAC"
```

### Specific Browser

```bash
# Chrome only
bunx playwright test --project=chromium

# Firefox only
bunx playwright test --project=firefox

# Safari only
bunx playwright test --project=webkit
```

### Debug Mode

```bash
# UI mode (interactive)
bunx playwright test --ui

# Debug mode (step-by-step)
bunx playwright test --debug

# Show browser during test
bunx playwright test --headed
```

### CI Mode

```bash
# Run in CI (fail-fast, no parallelism)
CI=true bunx playwright test
```

## Test Structure

```
e2e/
├── fixtures/
│   ├── auth.fixture.ts          # Login/logout helpers
│   ├── org.fixture.ts           # Organization helpers
│   └── subscription.fixture.ts  # Subscription helpers
│
├── tests/
│   ├── multi-tenant.spec.ts     # Org isolation tests
│   ├── subscription-gates.spec.ts # Plan access tests
│   └── rbac.spec.ts             # Permission tests
│
├── mocks/
│   └── api-mocks.ts             # API mocking (optional)
│
├── test-artifacts/              # Screenshots, videos, traces
│
└── playwright.config.ts         # Playwright configuration
```

## Writing Tests

### Basic Test

```typescript
import { test, expect } from '../fixtures/auth.fixture';

test.describe('Feature', () => {
  test('should do something', async ({ page, loginAs }) => {
    // Login
    await loginAs('test@example.com');
    
    // Navigate
    await page.goto('/dashboard');
    
    // Assert
    await expect(page.locator('[data-testid="feature"]')).toBeVisible();
  });
});
```

### Using Fixtures

```typescript
// Auth fixture
await loginAs('user@example.com', 'password');
await logout();

// Organization fixture
const orgId = await createOrg('My Org');
await switchToOrg('My Org');
const currentOrg = await getCurrentOrg();

// Subscription fixture
const plan = await getCurrentPlan();
await upgradePlan('pro');
const canAccess = await canAccessFeature('ai_agents');
```

### Testing Multi-Tenancy

```typescript
test('should isolate org data', async ({ page, loginAs }) => {
  await loginAs('multi-org@example.com');
  
  // Org 1
  await page.goto('/org-1/dashboard/contacts');
  const org1Contacts = await page.locator('.contact').count();
  
  // Org 2
  await page.click('[data-testid="org-switcher"]');
  await page.click('[data-testid="org-2"]');
  await page.waitForURL(/\/org-2\//);
  
  const org2Contacts = await page.locator('.contact').count();
  
  // Data should be different
  expect(org1Contacts).not.toEqual(org2Contacts);
});
```

### Testing Subscription Gates

```typescript
test('should block premium feature', async ({ page, loginAs }) => {
  await loginAs('free-user@example.com');
  
  await page.goto('/dashboard/calendar');
  
  // Should redirect to billing
  expect(page.url()).toContain('/billing');
});
```

### Testing RBAC

```typescript
test('should restrict billing to owner', async ({ page, loginAs }) => {
  await loginAs('member@example.com');
  
  await page.goto('/settings/billing');
  
  // Should redirect
  expect(page.url()).not.toContain('/billing');
});
```

## Test Data

### Test Users

| Email | Role | Plan | Purpose |
|-------|------|------|---------|
| `owner@example.com` | Owner | Pro | Test owner permissions |
| `admin@example.com` | Admin | Pro | Test admin permissions |
| `member@example.com` | Member | Pro | Test member permissions |
| `viewer@example.com` | Viewer | Pro | Test viewer permissions |
| `free-user@example.com` | Member | Free | Test free plan limits |
| `pro-user@example.com` | Member | Pro | Test pro plan access |
| `multi-org@example.com` | Owner | Pro | Test org switching |

### Test Organizations

- **Org 1**: Test organization for primary user
- **Org 2**: Test organization for switching scenarios
- **Delete Me**: Organization for deletion tests

## Debugging Failed Tests

### 1. View Test Report

```bash
bunx playwright show-report
```

### 2. View Screenshots & Videos

```bash
# Open test artifacts folder
open e2e/test-artifacts/
```

### 3. Run with Tracing

```bash
# Tests automatically record traces on retry
# View trace in browser
bunx playwright show-trace e2e/test-artifacts/*/trace.zip
```

### 4. Debug Interactively

```bash
# UI mode with interactive debugger
bunx playwright test --ui

# Debug mode with step-through
bunx playwright test --debug
```

### 5. Add Console Logs

```typescript
test('debug test', async ({ page }) => {
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  await page.goto('/dashboard');
});
```

## CI/CD Integration

### GitHub Actions

```yaml
# .github/workflows/e2e.yml
name: E2E Tests

on: [push, pull_request]

jobs:
  e2e:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
      
      - uses: oven-sh/setup-bun@v1
        with:
          bun-version: latest
      
      - name: Install dependencies
        run: bun install
      
      - name: Install Playwright browsers
        run: bunx playwright install --with-deps
      
      - name: Start dev server
        run: bun run dev &
        
      - name: Run E2E tests
        run: bunx playwright test
        
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/
```

## Troubleshooting

### Tests Timeout

```bash
# Increase timeout
bunx playwright test --timeout=60000

# Or in config:
// playwright.config.ts
export default defineConfig({
  timeout: 60000,
});
```

### Tests Fail Intermittently

```typescript
// Add retries
export default defineConfig({
  retries: process.env.CI ? 2 : 0,
});

// Use networkidle
await page.waitForLoadState('networkidle');
```

### Tests Can't Find Elements

```typescript
// Wait for element first
await page.waitForSelector('[data-testid="element"]');
await page.click('[data-testid="element"]');

// Or use expect with timeout
await expect(page.locator('[data-testid="element"]')).toBeVisible({
  timeout: 10000,
});
```

### Dev Server Not Running

```bash
# Manually start dev server
bun run dev

# Or use script
./test-e2e.sh  # Automatically starts if not running
```

## Next Steps

1. Run tests: `./test-e2e.sh`
2. Fix any failing tests
3. Add more test coverage
4. Integrate with CI/CD

## Resources

- [Playwright Docs](https://playwright.dev)
- [Test Examples](https://playwright.dev/docs/intro)
- [Fixtures](https://playwright.dev/docs/test-fixtures)
- [Assertions](https://playwright.dev/docs/test-assertions)
