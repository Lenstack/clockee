/**
 * Quick Smoke Test
 * 
 * Uses provided test credentials to verify the complete user flow works.
 * This is a smoke test that can be run quickly to verify the app is functional.
 * 
 * Credentials:
 * Email: test@hotmail.com
 * Password: test123456789*
 */

import { test, expect } from '../fixtures';

test.describe('Quick Smoke Test - Real Credentials', () => {
  const testEmail = 'test@hotmail.com';
  const testPassword = 'test123456789*';
  const testOrgName = `E2E Test ${Date.now()}`;

  test.beforeEach(async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/sign-in');
  });

  test('should complete sign-in to dashboard flow', async ({ page }) => {
    test.setTimeout(60000); // Extended timeout for real API calls

    await test.step('Sign in with test account', async () => {
      await page.fill('[name="email"]', testEmail);
      await page.fill('[name="password"]', testPassword);
      await page.click('button[type="submit"]');
      
      // Wait for organizations page
      await page.waitForURL(/\/organizations/, { timeout: 15000 });
      await expect(page.locator('[data-testid="org-list"]')).toBeVisible();
    });

    await test.step('Create test organization', async () => {
      await page.click('[data-testid="create-org"]');
      await page.fill('[name="orgName"]', testOrgName);
      await page.fill('[name="orgSlug"]', `e2e-test-${Date.now()}`);
      await page.click('button[type="submit"]');
      
      // Wait for onboarding or dashboard
      await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 });
    });

    await test.step('Verify organization created', async () => {
      // Should be on onboarding or dashboard
      const url = page.url();
      
      if (url.includes('onboarding')) {
        // Skip onboarding steps
        await page.click('[data-testid="onboarding-skip"]').catch(() => {});
        await page.waitForTimeout(1000);
        await page.click('[data-testid="onboarding-skip"]').catch(() => {});
        await page.waitForTimeout(1000);
        await page.click('[data-testid="complete-onboarding"]').catch(() => {});
        await page.waitForTimeout(2000);
      }
      
      // Navigate to dashboard
      await page.goto('/');
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
      
      // Verify dashboard is visible
      await expect(page.locator('[data-testid="dashboard-welcome"]')).toBeVisible();
    });

    await test.step('Sign out', async () => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL('/sign-in', { timeout: 5000 });
      await expect(page.locator('h1')).toContainText('Sign In');
    });
  });

  test('should access billing page after sign in', async ({ page }) => {
    test.setTimeout(60000);

    await test.step('Sign in', async () => {
      await page.fill('[name="email"]', testEmail);
      await page.fill('[name="password"]', testPassword);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/organizations/, { timeout: 15000 });
    });

    await test.step('Create organization if needed', async () => {
      try {
        const createButton = page.locator('[data-testid="create-org"]');
        if (await createButton.isVisible()) {
          await createButton.click();
          await page.fill('[name="orgName"]', `Billing Test ${Date.now()}`);
          await page.fill('[name="orgSlug"]', `billing-test-${Date.now()}`);
          await page.click('button[type="submit"]');
          await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 });
        }
      } catch {
        // Already have organization
      }
    });

    await test.step('Navigate to billing page', async () => {
      await page.goto('/settings/billing');
      await page.waitForLoadState('networkidle');
      
      // Should see billing page elements
      await expect(page.locator('[data-testid="current-plan-badge"]')).toBeVisible();
    });

    await test.step('Sign out', async () => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL('/sign-in', { timeout: 5000 });
    });
  });

  test('should handle multiple organization creation and switching', async ({ page }) => {
    test.setTimeout(90000);

    const org1 = `Smoke Test Org 1 ${Date.now()}`;
    const org2 = `Smoke Test Org 2 ${Date.now()}`;

    await test.step('Sign in', async () => {
      await page.fill('[name="email"]', testEmail);
      await page.fill('[name="password"]', testPassword);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/organizations/, { timeout: 15000 });
    });

    await test.step('Create first organization', async () => {
      await page.click('[data-testid="create-org"]');
      await page.fill('[name="orgName"]', org1);
      await page.fill('[name="orgSlug"]', `smoke-1-${Date.now()}`);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 });
      
      // Skip onboarding
      const skipButtons = page.locator('[data-testid="onboarding-skip"]');
      await skipButtons.first().click().catch(() => {});
      await page.waitForTimeout(1000);
    });

    await test.step('Create second organization', async () => {
      await page.goto('/organizations');
      
      await page.click('[data-testid="create-org"]');
      await page.fill('[name="orgName"]', org2);
      await page.fill('[name="orgSlug"]', `smoke-2-${Date.now()}`);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 });
      
      // Skip onboarding
      const skipButtons = page.locator('[data-testid="onboarding-skip"]');
      await skipButtons.first().click().catch(() => {});
      await page.waitForTimeout(1000);
    });

    await test.step('Switch to first organization', async () => {
      // Click org switcher
      await page.click('[data-testid="org-switcher"]');
      await page.waitForSelector('[data-testid="org-list"]', { timeout: 5000 });
      
      // Select first org
      await page.click(`[data-testid="org-item-${org1}"]`).catch(async () => {
        // Fallback selector
        await page.getByText(org1).first().click();
      });
      
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
    });

    await test.step('Switch to second organization', async () => {
      // Click org switcher
      await page.click('[data-testid="org-switcher"]');
      await page.waitForSelector('[data-testid="org-list"]', { timeout: 5000 });
      
      // Select second org
      await page.click(`[data-testid="org-item-${org2}"]`).catch(async () => {
        // Fallback selector
        await page.getByText(org2).first().click();
      });
      
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
    });

    await test.step('Sign out', async () => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL('/sign-in', { timeout: 5000 });
    });
  });
});
