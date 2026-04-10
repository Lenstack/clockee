# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: multi-tenant.spec.ts >> Multi-Tenancy >> should prevent accessing another org via direct URL
- Location: e2e/tests/multi-tenant.spec.ts:80:3

# Error details

```
TimeoutError: page.waitForURL: Timeout 10000ms exceeded.
=========================== logs ===========================
waiting for navigation until "load"
============================================================
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - generic [ref=e5]:
    - link "home" [ref=e7] [cursor=pointer]:
      - /url: /
      - img "logo" [ref=e8]
    - generic [ref=e9]:
      - paragraph [ref=e10]: Welcome back!
      - link "Don't have an account?" [ref=e11] [cursor=pointer]:
        - /url: /sign-up
    - generic [ref=e12]:
      - group [ref=e14]:
        - generic [ref=e15]:
          - group [ref=e16]:
            - generic [ref=e17]: Email
            - textbox "Email" [ref=e18]:
              - /placeholder: max.leiter@example.com
              - text: org1-user@example.com
          - group [ref=e19]:
            - generic [ref=e20]: Password
            - textbox "Password" [ref=e21]:
              - /placeholder: ••••••••
              - text: Test1234!
          - group [ref=e22]:
            - button "Sign In" [ref=e23]
      - generic [ref=e24]:
        - link "Forgot password?" [ref=e25] [cursor=pointer]:
          - /url: /forgot-password
        - link "Magic Link" [ref=e26] [cursor=pointer]:
          - /url: /magic-link
  - generic [ref=e29]:
    - button "Google" [ref=e30]:
      - img
      - generic [ref=e31]: Google
    - button "Microsoft" [ref=e32]:
      - img
      - generic [ref=e33]: Microsoft
    - button "Discord" [ref=e34]:
      - img
      - generic [ref=e35]: Discord
```

# Test source

```ts
  1   | /**
  2   |  * Combined E2E Test Fixture
  3   |  * 
  4   |  * Combines all fixtures (auth, org, subscription) for use in tests.
  5   |  */
  6   | 
  7   | import { test as base, expect } from '@playwright/test';
  8   | 
  9   | type AuthFixture = {
  10  |   loginAs: (email: string, password?: string) => Promise<void>;
  11  |   logout: () => Promise<void>;
  12  |   getCurrentUser: () => Promise<{ email: string; name: string } | null>;
  13  | };
  14  | 
  15  | type OrgFixture = {
  16  |   createOrg: (name: string) => Promise<string>;
  17  |   switchToOrg: (orgName: string) => Promise<void>;
  18  |   getCurrentOrg: () => Promise<string | null>;
  19  |   deleteOrg: (orgName: string) => Promise<void>;
  20  | };
  21  | 
  22  | type SubscriptionFixture = {
  23  |   getCurrentPlan: () => Promise<string>;
  24  |   upgradePlan: (planName: 'free' | 'basic' | 'pro' | 'enterprise') => Promise<void>;
  25  |   canAccessFeature: (feature: string) => Promise<boolean>;
  26  |   getUsage: () => Promise<{ credits: number; users: number; apiCalls: number }>;
  27  | };
  28  | 
  29  | /**
  30  |  * Extended test with all fixtures
  31  |  */
  32  | export const test = base.extend<AuthFixture & OrgFixture & SubscriptionFixture>({
  33  |   // Auth fixtures
  34  |   loginAs: async ({ page }, use) => {
  35  |     const loginAs = async (email: string, password: string = 'Test1234!') => {
  36  |       await page.goto('/sign-in');
  37  |       await page.fill('[name="email"]', email);
  38  |       await page.fill('[name="password"]', password);
  39  |       await page.click('button[type="submit"]');
> 40  |       await page.waitForURL(/\/organizations/, { timeout: 10000 });
      |                  ^ TimeoutError: page.waitForURL: Timeout 10000ms exceeded.
  41  |       await expect(page.locator('[data-testid="org-list"]')).toBeVisible();
  42  |     };
  43  |     await use(loginAs);
  44  |   },
  45  |   
  46  |   logout: async ({ page }, use) => {
  47  |     const logout = async () => {
  48  |       await page.click('[data-testid="user-menu"]');
  49  |       await page.click('[data-testid="sign-out"]');
  50  |       await page.waitForURL('/sign-in');
  51  |     };
  52  |     await use(logout);
  53  |   },
  54  |   
  55  |   getCurrentUser: async ({ page }, use) => {
  56  |     const getCurrentUser = async () => {
  57  |       try {
  58  |         const userMenu = await page.locator('[data-testid="user-menu"]');
  59  |         if (await userMenu.isVisible()) {
  60  |           const text = await userMenu.textContent();
  61  |           const [name, email] = text.split('\n');
  62  |           return { name: name?.trim() || '', email: email?.trim() || '' };
  63  |         }
  64  |       } catch {
  65  |         return null;
  66  |       }
  67  |       return null;
  68  |     };
  69  |     await use(getCurrentUser);
  70  |   },
  71  |   
  72  |   // Organization fixtures
  73  |   createOrg: async ({ page }, use) => {
  74  |     const createOrg = async (name: string) => {
  75  |       await page.goto('/organizations');
  76  |       await page.click('[data-testid="create-org"]');
  77  |       await page.fill('[name="orgName"]', name);
  78  |       await page.click('button[type="submit"]');
  79  |       await page.waitForTimeout(2000);
  80  |       const url = page.url();
  81  |       const orgId = url.match(/\/([^/]+)\/dashboard/)?.[1] || '';
  82  |       return orgId;
  83  |     };
  84  |     await use(createOrg);
  85  |   },
  86  |   
  87  |   switchToOrg: async ({ page }, use) => {
  88  |     const switchToOrg = async (orgName: string) => {
  89  |       await page.click('[data-testid="org-switcher"]');
  90  |       await page.waitForSelector('[data-testid="org-list"]', { timeout: 3000 });
  91  |       await page.click(`[data-testid="org-${orgName}"]`);
  92  |       await page.waitForURL(/\/dashboard/, { timeout: 10000 });
  93  |     };
  94  |     await use(switchToOrg);
  95  |   },
  96  |   
  97  |   getCurrentOrg: async ({ page }, use) => {
  98  |     const getCurrentOrg = async () => {
  99  |       try {
  100 |         const orgElement = page.locator('[data-testid="current-org"]');
  101 |         if (await orgElement.isVisible()) {
  102 |           return await orgElement.textContent();
  103 |         }
  104 |       } catch {
  105 |         return null;
  106 |       }
  107 |       return null;
  108 |     };
  109 |     await use(getCurrentOrg);
  110 |   },
  111 |   
  112 |   deleteOrg: async ({ page }, use) => {
  113 |     const deleteOrg = async (orgName: string) => {
  114 |       await page.goto('/organizations');
  115 |       const orgCard = page.locator(`[data-testid="org-card-${orgName}"]`);
  116 |       if (await orgCard.isVisible()) {
  117 |         await orgCard.click('[data-testid="org-menu"]');
  118 |         await page.click('[data-testid="delete-org"]');
  119 |         await page.fill('[name="confirmName"]', orgName);
  120 |         await page.click('[data-testid="confirm-delete"]');
  121 |         await page.waitForTimeout(2000);
  122 |       }
  123 |     };
  124 |     await use(deleteOrg);
  125 |   },
  126 |   
  127 |   // Subscription fixtures
  128 |   getCurrentPlan: async ({ page }, use) => {
  129 |     const getCurrentPlan = async () => {
  130 |       await page.goto('/settings/billing');
  131 |       await page.waitForSelector('[data-testid="current-plan"]', { timeout: 5000 });
  132 |       const planElement = page.locator('[data-testid="current-plan-badge"]');
  133 |       return (await planElement.textContent())?.toLowerCase() || 'free';
  134 |     };
  135 |     await use(getCurrentPlan);
  136 |   },
  137 |   
  138 |   upgradePlan: async ({ page }, use) => {
  139 |     const upgradePlan = async (planName: 'free' | 'basic' | 'pro' | 'enterprise') => {
  140 |       await page.goto('/settings/billing');
```