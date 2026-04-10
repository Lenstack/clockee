# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: rbac.spec.ts >> RBAC - Role-Based Access >> should prevent members from editing roles
- Location: e2e/tests/rbac.spec.ts:71:3

# Error details

```
Error: page.waitForURL: net::ERR_ABORTED; maybe frame was detached?
=========================== logs ===========================
waiting for navigation until "load"
  navigated to "http://localhost:5173/sign-in"
============================================================
```

# Test source

```ts
  1  | /**
  2  |  * Authentication Test Fixture
  3  |  * 
  4  |  * Provides authentication helpers for E2E tests.
  5  |  */
  6  | 
  7  | import { test as base, expect } from '@playwright/test';
  8  | 
  9  | type AuthFixture = {
  10 |   /** Login as a test user */
  11 |   loginAs: (email: string, password?: string) => Promise<void>;
  12 |   /** Logout current user */
  13 |   logout: () => Promise<void>;
  14 |   /** Get current user info */
  15 |   getCurrentUser: () => Promise<{ email: string; name: string } | null>;
  16 | };
  17 | 
  18 | /**
  19 |  * Extend Playwright test with auth fixtures
  20 |  */
  21 | export const test = base.extend<AuthFixture>({
  22 |   loginAs: async ({ page }, use) => {
  23 |     const loginAs = async (email: string, password: string = 'Test1234!') => {
  24 |       // Navigate to sign-in page
  25 |       await page.goto('/sign-in');
  26 |       
  27 |       // Fill credentials
  28 |       await page.fill('[name="email"]', email);
  29 |       await page.fill('[name="password"]', password);
  30 |       
  31 |       // Submit form
  32 |       await page.click('button[type="submit"]');
  33 |       
  34 |       // Wait for redirect to organizations page
> 35 |       await page.waitForURL(/\/organizations/, { timeout: 10000 });
     |                  ^ Error: page.waitForURL: net::ERR_ABORTED; maybe frame was detached?
  36 |       
  37 |       // Verify successful login
  38 |       await expect(page.locator('[data-testid="org-list"]')).toBeVisible();
  39 |     };
  40 |     
  41 |     await use(loginAs);
  42 |   },
  43 |   
  44 |   logout: async ({ page }, use) => {
  45 |     const logout = async () => {
  46 |       // Open user menu
  47 |       await page.click('[data-testid="user-menu"]');
  48 |       
  49 |       // Click sign out
  50 |       await page.click('[data-testid="sign-out"]');
  51 |       
  52 |       // Wait for redirect to sign-in
  53 |       await page.waitForURL('/sign-in');
  54 |       
  55 |       // Verify logged out
  56 |       await expect(page.locator('[name="email"]')).toBeVisible();
  57 |     };
  58 |     
  59 |     await use(logout);
  60 |   },
  61 |   
  62 |   getCurrentUser: async ({ page }, use) => {
  63 |     const getCurrentUser = async () => {
  64 |       // Try to get user info from header
  65 |       try {
  66 |         const userMenu = await page.locator('[data-testid="user-menu"]');
  67 |         if (await userMenu.isVisible()) {
  68 |           const text = await userMenu.textContent();
  69 |           const [name, email] = text.split('\n');
  70 |           return { name: name?.trim() || '', email: email?.trim() || '' };
  71 |         }
  72 |       } catch {
  73 |         return null;
  74 |       }
  75 |       return null;
  76 |     };
  77 |     
  78 |     await use(getCurrentUser);
  79 |   },
  80 | });
  81 | 
  82 | export { expect };
  83 | 
```