# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: quick-smoke-test.spec.ts >> Quick Smoke Test - Real Credentials >> should complete sign-in to dashboard flow
- Location: e2e/tests/quick-smoke-test.spec.ts:24:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('[data-testid="org-list"]')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for locator('[data-testid="org-list"]')

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner:
    - navigation [ref=e4]:
      - generic [ref=e6]:
        - generic [ref=e7]:
          - link "home" [ref=e8] [cursor=pointer]:
            - /url: /
            - img "logo" [ref=e9]
          - generic:
            - list
        - generic [ref=e11]:
          - button "Theme" [ref=e12]:
            - img
            - generic [ref=e13]: Theme
          - button "U" [ref=e14]:
            - generic [ref=e16]: U
  - generic [ref=e19]:
    - generic [ref=e20]:
      - generic [ref=e21]: Odontologia Ac
      - paragraph [ref=e22]: test-2
    - button [ref=e24]:
      - img
```

# Test source

```ts
  1   | /**
  2   |  * Quick Smoke Test
  3   |  * 
  4   |  * Uses provided test credentials to verify the complete user flow works.
  5   |  * This is a smoke test that can be run quickly to verify the app is functional.
  6   |  * 
  7   |  * Credentials:
  8   |  * Email: test@hotmail.com
  9   |  * Password: test123456789*
  10  |  */
  11  | 
  12  | import { test, expect } from '../fixtures';
  13  | 
  14  | test.describe('Quick Smoke Test - Real Credentials', () => {
  15  |   const testEmail = 'test@hotmail.com';
  16  |   const testPassword = 'test123456789*';
  17  |   const testOrgName = `E2E Test ${Date.now()}`;
  18  | 
  19  |   test.beforeEach(async ({ page }) => {
  20  |     await page.context().clearCookies();
  21  |     await page.goto('/sign-in');
  22  |   });
  23  | 
  24  |   test('should complete sign-in to dashboard flow', async ({ page }) => {
  25  |     test.setTimeout(60000); // Extended timeout for real API calls
  26  | 
  27  |     await test.step('Sign in with test account', async () => {
  28  |       await page.fill('[name="email"]', testEmail);
  29  |       await page.fill('[name="password"]', testPassword);
  30  |       await page.click('button[type="submit"]');
  31  |       
  32  |       // Wait for organizations page
  33  |       await page.waitForURL(/\/organizations/, { timeout: 15000 });
> 34  |       await expect(page.locator('[data-testid="org-list"]')).toBeVisible();
      |                                                              ^ Error: expect(locator).toBeVisible() failed
  35  |     });
  36  | 
  37  |     await test.step('Create test organization', async () => {
  38  |       await page.click('[data-testid="create-org"]');
  39  |       await page.fill('[name="orgName"]', testOrgName);
  40  |       await page.fill('[name="orgSlug"]', `e2e-test-${Date.now()}`);
  41  |       await page.click('button[type="submit"]');
  42  |       
  43  |       // Wait for onboarding or dashboard
  44  |       await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 });
  45  |     });
  46  | 
  47  |     await test.step('Verify organization created', async () => {
  48  |       // Should be on onboarding or dashboard
  49  |       const url = page.url();
  50  |       
  51  |       if (url.includes('onboarding')) {
  52  |         // Skip onboarding steps
  53  |         await page.click('[data-testid="onboarding-skip"]').catch(() => {});
  54  |         await page.waitForTimeout(1000);
  55  |         await page.click('[data-testid="onboarding-skip"]').catch(() => {});
  56  |         await page.waitForTimeout(1000);
  57  |         await page.click('[data-testid="complete-onboarding"]').catch(() => {});
  58  |         await page.waitForTimeout(2000);
  59  |       }
  60  |       
  61  |       // Navigate to dashboard
  62  |       await page.goto('/');
  63  |       await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
  64  |       
  65  |       // Verify dashboard is visible
  66  |       await expect(page.locator('[data-testid="dashboard-welcome"]')).toBeVisible();
  67  |     });
  68  | 
  69  |     await test.step('Sign out', async () => {
  70  |       await page.click('[data-testid="user-menu"]');
  71  |       await page.click('[data-testid="sign-out"]');
  72  |       await page.waitForURL('/sign-in', { timeout: 5000 });
  73  |       await expect(page.locator('h1')).toContainText('Sign In');
  74  |     });
  75  |   });
  76  | 
  77  |   test('should access billing page after sign in', async ({ page }) => {
  78  |     test.setTimeout(60000);
  79  | 
  80  |     await test.step('Sign in', async () => {
  81  |       await page.fill('[name="email"]', testEmail);
  82  |       await page.fill('[name="password"]', testPassword);
  83  |       await page.click('button[type="submit"]');
  84  |       await page.waitForURL(/\/organizations/, { timeout: 15000 });
  85  |     });
  86  | 
  87  |     await test.step('Create organization if needed', async () => {
  88  |       try {
  89  |         const createButton = page.locator('[data-testid="create-org"]');
  90  |         if (await createButton.isVisible()) {
  91  |           await createButton.click();
  92  |           await page.fill('[name="orgName"]', `Billing Test ${Date.now()}`);
  93  |           await page.fill('[name="orgSlug"]', `billing-test-${Date.now()}`);
  94  |           await page.click('button[type="submit"]');
  95  |           await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 });
  96  |         }
  97  |       } catch {
  98  |         // Already have organization
  99  |       }
  100 |     });
  101 | 
  102 |     await test.step('Navigate to billing page', async () => {
  103 |       await page.goto('/settings/billing');
  104 |       await page.waitForLoadState('networkidle');
  105 |       
  106 |       // Should see billing page elements
  107 |       await expect(page.locator('[data-testid="current-plan-badge"]')).toBeVisible();
  108 |     });
  109 | 
  110 |     await test.step('Sign out', async () => {
  111 |       await page.click('[data-testid="user-menu"]');
  112 |       await page.click('[data-testid="sign-out"]');
  113 |       await page.waitForURL('/sign-in', { timeout: 5000 });
  114 |     });
  115 |   });
  116 | 
  117 |   test('should handle multiple organization creation and switching', async ({ page }) => {
  118 |     test.setTimeout(90000);
  119 | 
  120 |     const org1 = `Smoke Test Org 1 ${Date.now()}`;
  121 |     const org2 = `Smoke Test Org 2 ${Date.now()}`;
  122 | 
  123 |     await test.step('Sign in', async () => {
  124 |       await page.fill('[name="email"]', testEmail);
  125 |       await page.fill('[name="password"]', testPassword);
  126 |       await page.click('button[type="submit"]');
  127 |       await page.waitForURL(/\/organizations/, { timeout: 15000 });
  128 |     });
  129 | 
  130 |     await test.step('Create first organization', async () => {
  131 |       await page.click('[data-testid="create-org"]');
  132 |       await page.fill('[name="orgName"]', org1);
  133 |       await page.fill('[name="orgSlug"]', `smoke-1-${Date.now()}`);
  134 |       await page.click('button[type="submit"]');
```