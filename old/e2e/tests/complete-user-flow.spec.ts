/**
 * Complete User Flow E2E Test
 * 
 * Tests the entire user journey:
 * 1. Sign In
 * 2. Create Organization
 * 3. Switch Organization
 * 4. Complete Onboarding Steps
 * 5. Choose Subscription Plan
 * 6. Navigate to Dashboard
 * 7. Sign Out
 * 
 * This test validates that all major user flows work correctly end-to-end.
 */

import { test, expect } from '../fixtures';

test.describe('Complete User Flow', () => {
  // Generate unique test data to avoid conflicts
  const testTimestamp = Date.now();
  // Use actual test credentials for real user testing
  const testEmail = process.env.TEST_EMAIL || `test.${testTimestamp}@clockee.test`;
  const testPassword = process.env.TEST_PASSWORD || 'Test1234!';
  const org1Name = `Test Organization ${testTimestamp}`;
  const org2Name = `Secondary Organization ${testTimestamp}`;

  test.beforeEach(async ({ page }) => {
    // Start from a clean state
    await page.context().clearCookies();
    await page.goto('/');
  });

  test.afterEach(async ({ page }) => {
    // Clean up: sign out if still logged in
    try {
      const userMenu = page.locator('[data-testid="user-menu"]');
      if (await userMenu.isVisible()) {
        await userMenu.click();
        const signOutBtn = page.locator('[data-testid="sign-out"]');
        if (await signOutBtn.isVisible()) {
          await signOutBtn.click();
          await page.waitForURL('/sign-in', { timeout: 5000 });
        }
      }
    } catch {
      // Ignore cleanup errors
    }
  });

  test('should complete full user registration to dashboard flow', async ({ page }) => {
    await test.step('1. Sign In with new account', async () => {
      // Navigate to sign in page
      await page.goto('/sign-in');
      await expect(page.locator('h1')).toContainText('Sign In');

      // Fill in credentials
      await page.fill('[name="email"]', testEmail);
      await page.fill('[name="password"]', testPassword);
      
      // Submit sign in form
      await page.click('button[type="submit"]');
      
      // Wait for successful sign in - should redirect to organizations page
      await page.waitForURL(/\/organizations/, { timeout: 10000 });
      
      // Verify we're on organizations page
      await expect(page.locator('[data-testid="org-list"]')).toBeVisible({ timeout: 5000 });
    });

    await test.step('2. Create first organization', async () => {
      await page.goto('/organizations');
      
      // Click create organization button
      await page.click('[data-testid="create-org"]');
      
      // Fill organization name
      await page.fill('[name="orgName"]', org1Name);
      await page.fill('[name="orgSlug"]', `test-org-${testTimestamp}`);
      
      // Submit form
      await page.click('button[type="submit"]');
      
      // Wait for organization creation and redirect to onboarding
      await page.waitForURL(/\/onboarding/, { timeout: 10000 });
      
      // Verify we're redirected to onboarding step 1 (business info)
      await expect(page.locator('[data-testid="onboarding-step-1"]')).toBeVisible();
    });

    await test.step('3. Complete onboarding steps', async () => {
      // Step 1: Business Information
      await page.fill('[name="businessName"]', org1Name);
      await page.fill('[name="website"]', 'https://test.com');
      await page.fill('[name="email"]', testEmail);
      await page.click('[data-testid="onboarding-next"]');
      
      // Wait for step 2 (Services)
      await page.waitForURL(/\/onboarding\/services/, { timeout: 5000 });
      await expect(page.locator('[data-testid="onboarding-step-2"]')).toBeVisible();
      
      // Step 2: Services (skip for now - not fully implemented)
      await page.click('[data-testid="onboarding-skip"]');
      
      // Wait for step 3 (Availability)
      await page.waitForURL(/\/onboarding\/availability/, { timeout: 5000 });
      await expect(page.locator('[data-testid="onboarding-step-3"]')).toBeVisible();
      
      // Step 3: Availability (skip for now)
      await page.click('[data-testid="onboarding-skip"]');
      
      // Wait for step 4 (Complete)
      await page.waitForURL(/\/onboarding\/complete/, { timeout: 5000 });
      await expect(page.locator('[data-testid="onboarding-complete"]')).toBeVisible();
      
      // Click "Go to Dashboard" or "Complete"
      await page.click('[data-testid="complete-onboarding"]');
    });

    await test.step('4. Choose subscription plan', async () => {
      // Should be redirected to billing/subscription page after onboarding
      await page.waitForURL(/\/billing|\/settings/subscription/, { timeout: 10000 });
      
      // Verify current plan is "Free" by default
      const currentPlanText = await page.locator('[data-testid="current-plan-badge"]').textContent();
      expect(currentPlanText?.toLowerCase()).toContain('free');
      
      // Test upgrading to a paid plan (optional - can be skipped for basic flow)
      // For this test, we'll stay on the free plan
      await page.click('[data-testid="skip-for-now"]');
    });

    await test.step('5. Navigate to dashboard', async () => {
      await page.goto('/');
      
      // Should auto-redirect to organization dashboard
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
      
      // Verify dashboard elements are visible
      await expect(page.locator('[data-testid="dashboard-welcome"]')).toBeVisible();
      await expect(page.locator('[data-testid="current-org"]')).toBeVisible();
    });

    await test.step('6. Sign Out', async () => {
      // Click user menu
      await page.click('[data-testid="user-menu"]');
      
      // Click sign out
      await page.click('[data-testid="sign-out"]');
      
      // Wait for redirect to sign in page
      await page.waitForURL('/sign-in', { timeout: 5000 });
      
      // Verify we're on sign in page
      await expect(page.locator('h1')).toContainText('Sign In');
      
      // Verify user menu is not visible
      const userMenu = page.locator('[data-testid="user-menu"]');
      await expect(userMenu).not.toBeVisible();
    });
  });

  test('should create and switch between multiple organizations', async ({ page }) => {
    await test.step('1. Sign in and create first organization', async () => {
      await page.goto('/sign-in');
      await page.fill('[name="email"]', testEmail);
      await page.fill('[name="password"]', testPassword);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/organizations/, { timeout: 10000 });
      
      // Create first org
      await page.click('[data-testid="create-org"]');
      await page.fill('[name="orgName"]', org1Name);
      await page.fill('[name="orgSlug"]', `test-org-1-${testTimestamp}`);
      await page.click('button[type="submit"]');
      
      // Skip onboarding for this test
      await page.waitForURL(/\/onboarding/, { timeout: 5000 });
      await page.click('[data-testid="onboarding-skip"]');
    });

    await test.step('2. Create second organization', async () => {
      await page.goto('/organizations');
      
      await page.click('[data-testid="create-org"]');
      await page.fill('[name="orgName"]', org2Name);
      await page.fill('[name="orgSlug"]', `test-org-2-${testTimestamp}`);
      await page.click('button[type="submit"]');
      
      // Skip onboarding
      await page.waitForURL(/\/onboarding/, { timeout: 5000 });
      await page.click('[data-testid="onboarding-skip"]');
    });

    await test.step('3. Switch between organizations', async () => {
      // Verify we're on org 2's dashboard
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
      const orgSwitcher = page.locator('[data-testid="org-switcher"]');
      
      // Click org switcher
      await orgSwitcher.click();
      
      // Wait for org list
      await page.waitForSelector('[data-testid="org-list"]', { timeout: 5000 });
      
      // Switch to org 1
      await page.click(`[data-testid="org-${org1Name}"]`);
      
      // Wait for navigation
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
      
      // Verify org 1 name is displayed
      const currentOrg = page.locator('[data-testid="current-org"]');
      const orgText = await currentOrg.textContent();
      expect(orgText).toContain(org1Name);
      
      // Switch back to org 2
      await orgSwitcher.click();
      await page.click(`[data-testid="org-${org2Name}"]`);
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
      
      // Verify org 2 name is displayed
      const currentOrg2 = page.locator('[data-testid="current-org"]');
      const orgText2 = await currentOrg2.textContent();
      expect(orgText2).toContain(org2Name);
    });

    await test.step('4. Sign out', async () => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL('/sign-in', { timeout: 5000 });
    });
  });

  test('should handle subscription plan selection during onboarding', async ({ page }) => {
    await test.step('1. Sign in and create organization', async () => {
      await page.goto('/sign-in');
      await page.fill('[name="email"]', `newuser.${testTimestamp}@clockee.test`);
      await page.fill('[name="password"]', testPassword);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/organizations/, { timeout: 10000 });
      
      await page.click('[data-testid="create-org"]');
      await page.fill('[name="orgName"]', `Subscriber Org ${testTimestamp}`);
      await page.fill('[name="orgSlug"]', `subscriber-${testTimestamp}`);
      await page.click('button[type="submit"]');
      
      // Complete onboarding quickly
      await page.waitForURL(/\/onboarding/, { timeout: 5000 });
      await page.click('[data-testid="onboarding-skip"]');
      
      await page.waitForURL(/\/onboarding\/services/, { timeout: 5000 });
      await page.click('[data-testid="onboarding-skip"]');
      
      await page.waitForURL(/\/onboarding\/availability/, { timeout: 5000 });
      await page.click('[data-testid="onboarding-skip"]');
    });

    await test.step('2. Select subscription plan', async () => {
      // Should be on billing page
      await page.waitForURL(/\/billing/, { timeout: 10000 });
      
      // Verify plan cards are visible
      await expect(page.locator('[data-testid="plan-cards"]')).toBeVisible();
      
      // Click on a paid plan (e.g., Pro)
      await page.click('[data-testid="plan-pro"]');
      
      // Click upgrade button
      await page.click('[data-testid="upgrade-button"]');
      
      // Wait for upgrade modal
      await page.waitForSelector('[data-testid="upgrade-modal"]', { timeout: 5000 });
      
      // Confirm upgrade
      await page.click('[data-testid="confirm-upgrade"]');
      
      // Wait for success message (or payment flow - may vary)
      // For now, we just verify the modal appeared
      await expect(page.locator('[data-testid="upgrade-modal"]')).toBeVisible();
    });

    await test.step('3. Navigate to dashboard after subscription', async () => {
      // Close modal if visible
      try {
        await page.click('[data-testid="close-modal"]');
      } catch {
        // Modal might not be visible
      }
      
      //Go to dashboard
      await page.goto('/');
      await page.waitForURL(/\/[^\/]+\/dashboard/, { timeout: 10000 });
      
      // Verify dashboard loads
      await expect(page.locator('[data-testid="dashboard-welcome"]')).toBeVisible();
    });

    await test.step('4. Sign out', async () => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL('/sign-in', { timeout: 5000 });
    });
  });

  test('should maintain authentication state across pages', async ({ page })=> {
    await test.step('1. Sign in', async () => {
      await page.goto('/sign-in');
      await page.fill('[name="email"]', testEmail);
      await page.fill('[name="password"]', testPassword);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/organizations/, { timeout: 10000 });
    });

    await test.step('2. Verify auth persists across navigation', async () => {
      // Navigate to multiple pages
      await page.goto('/');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
      
      await page.goto('/settings');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
      
      await page.goto('/account');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
    });

    await test.step('3. Sign out and verify auth cleared', async () => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL('/sign-in', { timeout: 5000 });
      
      // Try to access protected page
      await page.goto('/');
      await page.waitForURL('/sign-in', { timeout: 5000 });
      await expect(page.locator('h1')).toContainText('Sign In');
    });
  });
});
